import {
  Background,
  BackgroundVariant,
  ReactFlow,
  type Connection,
  type NodeMouseHandler,
  type OnEdgesChange,
  type OnNodesChange,
  type ReactFlowInstance
} from "@xyflow/react";
import type { DragEvent } from "react";
import FilterEdge from "../edges/FilterEdge";
import MakeStyleNode from "../nodes/MakeStyleNode";
import type {
  ClientPoint,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeKind
} from "../model/types";
import { getDragType } from "./NodePalette";

const nodeTypes = {
  makeStyleNode: MakeStyleNode
};

const edgeTypes = {
  filterEdge: FilterEdge
};

function isWorkflowNodeKind(value: string): value is WorkflowNodeKind {
  return (
    value === "trigger" ||
    value === "http" ||
    value === "filter" ||
    value === "integration" ||
    value === "router" ||
    value === "crm" ||
    value === "code" ||
    value === "ai" ||
    value === "wait" ||
    value === "mdr_form" ||
    value === "mdr_form_step" ||
    value === "mdr_approval" ||
    value === "mdr_notification"
  );
}

interface AutomationCanvasProps {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  onNodesChange: OnNodesChange<WorkflowNode>;
  onEdgesChange: OnEdgesChange<WorkflowEdge>;
  onConnect: (connection: Connection) => void;
  onDropTemplateToCanvas: (kind: WorkflowNodeKind, clientPoint: ClientPoint) => void;
  onInit: (instance: ReactFlowInstance<WorkflowNode, WorkflowEdge>) => void;
  onNodeClick: NodeMouseHandler<WorkflowNode>;
  onNodeContextMenu: NodeMouseHandler<WorkflowNode>;
  onNodeDrag: NodeMouseHandler<WorkflowNode>;
  onNodeDragStop: NodeMouseHandler<WorkflowNode>;
  onCanvasClick: () => void;
}

export default function AutomationCanvas({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onDropTemplateToCanvas,
  onInit,
  onNodeClick,
  onNodeContextMenu,
  onNodeDrag,
  onNodeDragStop,
  onCanvasClick
}: AutomationCanvasProps) {
  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const dragType = event.dataTransfer.getData(getDragType());
    if (!isWorkflowNodeKind(dragType)) {
      return;
    }

    onDropTemplateToCanvas(dragType, {
      x: event.clientX,
      y: event.clientY
    });
  }

  return (
    <div className="automation-canvas" onDragOver={handleDragOver} onDrop={handleDrop}>
      <ReactFlow<WorkflowNode, WorkflowEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onInit={onInit}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onNodeContextMenu={onNodeContextMenu}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onPaneClick={onCanvasClick}
        fitView
        minZoom={0.4}
        maxZoom={1.8}
        deleteKeyCode={["Backspace", "Delete"]}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1.1} color="#ccd3db" />
      </ReactFlow>
    </div>
  );
}
