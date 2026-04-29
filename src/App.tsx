import React, { useState } from "react";
import { MindMap } from "./components/MindMap/MindMap";
import { FormEditor } from "./components/FormEditor/FormEditor";
import { DataViewer } from "./components/DataViewer/DataViewer";
import { ImportModal } from "./components/ImportModal/ImportModal";
import { LoginPage } from "./components/LoginPage";
import { SettingsModal } from "./components/SettingsModal";
import { FileBrowser } from "./components/FileBrowser/FileBrowser";
import { useStore } from "./store/useStore";
import { Layers, FileJson, Layout, Upload, LogOut, Settings, FolderTree, FileSearch, X } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function formatColor(name: string): { bg: string; border: string; dot: string; text: string } {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "yaml" || ext === "yml") return { bg: "bg-purple-50", border: "border-purple-100", dot: "bg-purple-500", text: "text-purple-700" };
  if (ext === "xml") return { bg: "bg-blue-50", border: "border-blue-100", dot: "bg-blue-500", text: "text-blue-700" };
  return { bg: "bg-orange-50", border: "border-orange-100", dot: "bg-orange-500", text: "text-orange-700" };
}

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface PanelProps {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClose: () => void;
  className?: string;
}

const Panel: React.FC<PanelProps> = ({ title, icon, children, onClose, className }) => {
  return (
    <section className={cn("flex flex-col bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden transition-all duration-300", className)}>
      <div className="px-4 py-3 border-b bg-white flex items-center justify-between shrink-0">
        <span className="text-sm font-bold text-gray-800 flex items-center gap-2 uppercase tracking-wider">
          <span className="text-blue-600">{icon}</span> {title}
        </span>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-600 transition-colors"
          title="Close Panel"
        >
          <X size={18} />
        </button>
      </div>
      <div className="flex-1 overflow-hidden relative">
        {children}
      </div>
    </section>
  );
};

interface ViewToggleProps {
  label: string;
  icon: React.ReactNode;
  isActive: boolean;
  onToggle: () => void;
}

const ViewToggle: React.FC<ViewToggleProps> = ({ label, icon, isActive, onToggle }) => (
  <button
    onClick={onToggle}
    className={cn(
      "flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all",
      isActive
        ? "bg-blue-100 text-blue-700 border border-blue-200"
        : "bg-gray-100 text-gray-500 hover:bg-gray-200 border border-transparent"
    )}
  >
    {icon}
    {label}
  </button>
);

function App() {
  const { isAuthenticated, logout, collapsed, setCollapsed, currentFile, toastMessage } = useStore();
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div className="flex flex-col h-screen bg-[#f1f5f9] overflow-hidden font-sans">
      {/* Header */}
      <header className="h-14 bg-white border-b flex items-center justify-between px-4 shrink-0 shadow-sm z-20">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-1.5 rounded-lg shadow-lg shadow-blue-100">
            <Layers className="text-white" size={20} />
          </div>
          <div className="flex flex-col">
            <h1 className="text-sm font-black text-gray-900 leading-none uppercase tracking-tight">MindSchema Studio</h1>
            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-0.5">Container Management System</span>
          </div>
        </div>

        {/* View Toggles */}
        <div className="flex items-center gap-2 px-4">
          <ViewToggle
            label="Explorer"
            icon={<FolderTree size={12} />}
            isActive={!collapsed.browser}
            onToggle={() => setCollapsed("browser", !collapsed.browser)}
          />
          <ViewToggle
            label="Structure"
            icon={<Layout size={12} />}
            isActive={!collapsed.left}
            onToggle={() => setCollapsed("left", !collapsed.left)}
          />
          <ViewToggle
            label="Editor"
            icon={<FileJson size={12} />}
            isActive={!collapsed.middle}
            onToggle={() => setCollapsed("middle", !collapsed.middle)}
          />
          <ViewToggle
            label="Preview"
            icon={<Layers size={12} />}
            isActive={!collapsed.right}
            onToggle={() => setCollapsed("right", !collapsed.right)}
          />
        </div>

        <div className="flex items-center gap-2">
          {currentFile && (() => {
            const c = formatColor(currentFile.name);
            return (
              <div className={`flex items-center gap-2 px-3 py-1.5 ${c.bg} border ${c.border} rounded-lg mr-3`}>
                <div className={`w-1.5 h-1.5 rounded-full ${c.dot} animate-pulse`} />
                <span className={`text-xs font-bold ${c.text} uppercase tracking-wider`}>{currentFile.name}</span>
              </div>
            );
          })()}

          <button
            onClick={() => setIsImportOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 rounded-lg transition-all font-bold text-xs text-gray-700 border border-gray-200 shadow-sm active:scale-95"
          >
            <Upload size={14} className="text-blue-600" /> IMPORT
          </button>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 hover:bg-gray-100 text-gray-500 hover:text-blue-600 rounded-lg transition-all"
            title="Settings"
          >
            <Settings size={18} />
          </button>
          <button
            onClick={logout}
            className="p-2 hover:bg-red-50 text-gray-500 hover:text-red-600 rounded-lg transition-all"
            title="Secure Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden p-3 gap-3">
        {/* File Browser Panel */}
        {!collapsed.browser && (
          <Panel
            title="Explorer"
            icon={<FolderTree size={16} />}
            onClose={() => setCollapsed("browser", true)}
            className="w-96"
          >
            <FileBrowser />
          </Panel>
        )}

        <div className="flex-1 flex gap-3 min-w-0 overflow-hidden">
          {!currentFile ? (
            <div className="flex-1 bg-white rounded-2xl border border-gray-200 shadow-sm flex flex-col items-center justify-center gap-6 animate-in fade-in zoom-in-95 duration-500">
              <div className="w-24 h-24 bg-blue-50 rounded-3xl flex items-center justify-center text-blue-600 shadow-inner">
                <FileSearch size={48} strokeWidth={1.5} />
              </div>
              <div className="text-center">
                <h2 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-2">Ready to Engineer?</h2>
                <p className="text-gray-400 text-sm font-medium max-w-xs leading-relaxed">
                  Select a configuration file from the <span className="text-blue-600 font-bold"> Workspace Explorer</span> on the left to start modeling.
                </p>
              </div>
              <div className="flex gap-2">
                <div className="px-3 py-1 bg-gray-100 rounded-full text-[10px] font-black text-gray-400 uppercase tracking-widest">JSON</div>
                <div className="px-3 py-1 bg-gray-100 rounded-full text-[10px] font-black text-gray-400 uppercase tracking-widest">YAML</div>
                <div className="px-3 py-1 bg-gray-100 rounded-full text-[10px] font-black text-gray-400 uppercase tracking-widest">XML</div>
              </div>
            </div>
          ) : (
            <>
              {(() => {
                const visibleCount = [!collapsed.left, !collapsed.middle, !collapsed.right].filter(Boolean).length;
                const getPanelClass = (index: number) => {
                  if (visibleCount === 1) return "flex-1";
                  if (visibleCount === 2) return "flex-1 min-w-0";
                  return index === 0 ? "flex-1 min-w-0" : "flex-1 min-w-0";
                };
                const panels = [
                  { show: !collapsed.left, title: "Structure", icon: <Layout size={16} />, onClose: () => setCollapsed("left", true), component: <MindMap /> },
                  { show: !collapsed.middle, title: "Editor", icon: <FileJson size={16} />, onClose: () => setCollapsed("middle", true), component: <FormEditor /> },
                  { show: !collapsed.right, title: "Preview", icon: <Layers size={16} />, onClose: () => setCollapsed("right", true), component: <DataViewer /> },
                ];
                return panels.map((panel, idx) => panel.show ? (
                  <Panel
                    key={panel.title}
                    title={panel.title}
                    icon={panel.icon}
                    onClose={panel.onClose}
                    className={getPanelClass(idx)}
                  >
                    {panel.component}
                  </Panel>
                ) : null);
              })()}
            </>
          )}
        </div>
      </main>

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
      />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className={cn(
            "px-4 py-2.5 rounded-lg shadow-lg border text-sm font-bold",
            toastMessage.type === "success" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
          )}>
            {toastMessage.message}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;