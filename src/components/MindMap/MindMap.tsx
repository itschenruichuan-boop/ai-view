import React, { useMemo } from "react";
import type { Edge, Node, NodeTypes } from "reactflow";
import ReactFlow, { Background, Controls } from "reactflow";
import "reactflow/dist/style.css";
import { useStore } from "../../store/useStore";
import { SchemaNodeComponent } from "./SchemaNodeComponent";
import type { SchemaNode } from "../../types";

const nodeTypes: NodeTypes = {
  schemaNode: SchemaNodeComponent,
};

const NODE_WIDTH = 300;
const NODE_HEIGHT = 150;

const getSubtreeHeight = (node: SchemaNode): number => {
  if (!node.children || node.children.length === 0) {
    return NODE_HEIGHT;
  }
  return node.children.reduce((acc, child) => acc + getSubtreeHeight(child), 0);
};

function rjsfPathToKeyPath(rjsfPath: string): string {
  return rjsfPath.split("_").map(s => /^\d+$/.test(s) ? `item_${s}` : s).join(".");
}

const transformSchemaToFlow = (
  node: SchemaNode,
  activeKeyPath: string | null,
  x = 0,
  y = 0,
  nodes: Node[] = [],
    edges: Edge[] = [],
    level = 0,
    parentId?: string,
    index?: number,
    isFirst?: boolean,
    isLast?: boolean,
    parentType?: string,
    parentRjsfPath = "root"
  ): { nodes: Node[]; edges: Edge[] } => {
    const nodeId = node.id;
    const currentRjsfPath = level === 0 ? "root" : parentRjsfPath + "_" + node.key;
    const nodeKeyPath = rjsfPathToKeyPath(currentRjsfPath);

    nodes.push({
      id: nodeId,
      type: "schemaNode",
      position: { x, y },
      data: {
        key: node.key,
        type: node.type,
        required: node.required,
        additionalProperties: node.additionalProperties,
        isRoot: level === 0,
        parentId,
        index,
        isFirst,
        isLast,
        parentType: parentType,
        isActive: activeKeyPath !== null && nodeKeyPath === activeKeyPath,
      },
    });
  
    if (node.children && node.children.length > 0) {
      const totalSubtreeHeight = getSubtreeHeight(node);
      let startY = y - totalSubtreeHeight / 2;
  
      node.children.forEach((child, idx) => {
        const childSubtreeHeight = getSubtreeHeight(child);
        const childY = startY + childSubtreeHeight / 2;
        
        edges.push({
          id: `e-${nodeId}-${child.id}`,
          source: nodeId,
          target: child.id,
        });
        
        transformSchemaToFlow(
          child,
          activeKeyPath,
          x + NODE_WIDTH, 
          childY, 
          nodes, 
          edges, 
          level + 1, 
          nodeId, 
          idx,
          idx === 0,
          idx === (node.children?.length || 0) - 1,
          node.type,
          currentRjsfPath
        );
        startY += childSubtreeHeight;
      });
    }

  return { nodes, edges };
};

export const MindMap: React.FC = () => {
  const schema = useStore((state) => state.schema);
  const activeFieldPath = useStore((state) => state.activeFieldPath);

  const activeKeyPath = activeFieldPath ? rjsfPathToKeyPath(activeFieldPath) : null;

  const { nodes, edges } = useMemo(() => {
    return transformSchemaToFlow(schema, activeKeyPath);
  }, [schema, activeKeyPath]);

  return (
    <div className="w-full h-full bg-[#fbfbfb]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        onNodesChange={() => {}}
        onEdgesChange={() => {}}
        defaultEdgeOptions={{
          style: { stroke: "#94a3b8", strokeWidth: 2, strokeOpacity: 0.6 },
          type: "default",
        }}
      >
        <Background color="#e2e8f0" gap={20} />
        <Controls className="bg-white border-gray-200 shadow-sm rounded-lg overflow-hidden !m-4" />
      </ReactFlow>
    </div>
  );
};
