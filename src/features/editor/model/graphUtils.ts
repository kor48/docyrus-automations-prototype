import type { Connection } from "@xyflow/react";
import type { EdgeFilterConfig, WorkflowEdge } from "./types";

function edgeIdSuffix() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function canCreateEdge(connection: Connection): boolean {
  return connection.source !== connection.target;
}

export function createDefaultEdgeFilterConfig(): EdgeFilterConfig {
  return {
    isEnabled: false,
    sourcePath: "",
    operator: "equals",
    value: "",
    priority: 1
  };
}

export function buildWorkflowEdge(connection: Connection): WorkflowEdge | null {
  if (!canCreateEdge(connection)) {
    return null;
  }

  const sourceHandle = connection.sourceHandle ?? "out";
  const targetHandle = connection.targetHandle ?? "in";

  return {
    id: `edge_${connection.source}_${sourceHandle}_${connection.target}_${targetHandle}_${edgeIdSuffix()}`,
    source: connection.source,
    sourceHandle: connection.sourceHandle,
    target: connection.target,
    targetHandle: connection.targetHandle,
    type: "filterEdge",
    animated: false,
    selectable: true,
    data: {
      filter: createDefaultEdgeFilterConfig()
    }
  };
}
