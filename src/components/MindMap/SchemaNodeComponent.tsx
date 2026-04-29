import React from "react";
import type { NodeProps } from "reactflow";
import { Handle, Position } from "reactflow";
import { useStore } from "../../store/useStore";
import { Plus, Trash, ArrowUp, ArrowDown } from "lucide-react";
import type { SchemaType } from "../../types";

const typeColors: Record<SchemaType, string> = {
  string: "border-blue-200 bg-blue-50/50",
  number: "border-emerald-200 bg-emerald-50/50",
  boolean: "border-amber-200 bg-amber-50/50",
  object: "border-indigo-200 bg-indigo-50/50",
  array: "border-orange-200 bg-orange-50/50",
};

export const SchemaNodeComponent: React.FC<NodeProps> = ({ id, data }) => {
  const { updateNode, addNode, removeNode, reorderNode } = useStore();
  const { key, type, required, additionalProperties, isRoot, parentId, index, isFirst, isLast, parentType, isActive } = data;
  const isArrayItem = parentType === "array";

  return (
    <div className={`p-4 rounded-xl border-2 shadow-sm min-w-[180px] bg-white transition-all hover:shadow-md ${typeColors[type as SchemaType] || "border-gray-200"} ${isActive ? "active-mindmap-node" : ""}`}>
      <Handle 
        type="target" 
        position={Position.Left} 
        className="w-3 h-3 !bg-gray-400 border-2 border-white" 
      />
      
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <input
            className={`font-bold bg-transparent border-b border-transparent focus:border-blue-400 focus:outline-none w-full text-sm py-0.5 ${isArrayItem ? "text-orange-600" : ""}`}
            value={isArrayItem ? `Item #${index + 1}` : key}
            onChange={(e) => !isArrayItem && updateNode(id, { key: e.target.value })}
            disabled={isRoot || isArrayItem}
            placeholder="Field Name"
          />
          <div className="flex items-center gap-0.5">
            {isArrayItem && parentId && (
              <>
                <button
                  onClick={() => !isFirst && reorderNode(parentId, index, index - 1)}
                  className={`p-1 rounded-md transition-colors ${isFirst ? "text-gray-200 cursor-not-allowed" : "text-gray-400 hover:text-blue-500 hover:bg-blue-50"}`}
                  disabled={isFirst}
                  title="Move Up"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  onClick={() => !isLast && reorderNode(parentId, index, index + 1)}
                  className={`p-1 rounded-md transition-colors ${isLast ? "text-gray-200 cursor-not-allowed" : "text-gray-400 hover:text-blue-500 hover:bg-blue-50"}`}
                  disabled={isLast}
                  title="Move Down"
                >
                  <ArrowDown size={14} />
                </button>
              </>
            )}
            {!isRoot && (
              <button 
                onClick={() => removeNode(id)} 
                className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-1 rounded-md transition-colors"
                title="Remove Field"
              >
                <Trash size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            className="text-xs bg-white border border-gray-200 rounded-md px-2 py-1 outline-none focus:ring-1 focus:ring-blue-400 w-full"
            value={type}
            onChange={(e) => updateNode(id, { type: e.target.value as SchemaType })}
          >
            <option value="string">String</option>
            <option value="number">Number</option>
            <option value="boolean">Boolean</option>
            <option value="object">Object</option>
            <option value="array">Array</option>
          </select>

          {(type === "object" || type === "array") && (
            <button
              onClick={() => addNode(id)}
              className="bg-blue-600 text-white hover:bg-blue-700 p-1.5 rounded-md shadow-sm transition-all flex-shrink-0"
              title="Add Child Field"
            >
              <Plus size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-4 pt-1 border-t border-gray-100">
          <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-gray-600">
            <input
              type="checkbox"
              className="rounded text-blue-600 focus:ring-blue-500 w-3 h-3"
              checked={required}
              onChange={(e) => updateNode(id, { required: e.target.checked })}
            />
            Required
          </label>
          {type === "object" && (
            <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-gray-600">
              <input
                type="checkbox"
                className="rounded text-blue-600 focus:ring-blue-500 w-3 h-3"
                checked={additionalProperties}
                onChange={(e) => updateNode(id, { additionalProperties: e.target.checked })}
              />
              Dynamic KV
            </label>
          )}
        </div>
      </div>

      <Handle 
        type="source" 
        position={Position.Right} 
        className="w-3 h-3 !bg-gray-400 border-2 border-white" 
      />
    </div>
  );
};
