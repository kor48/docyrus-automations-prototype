import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps
} from "@xyflow/react";
import type { WorkflowEdge, WorkflowEdgeData } from "../model/types";

function FunnelIcon() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
      <path
        d="M3 5h18l-7 8v5l-4 2v-7L3 5z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function FilterEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  style,
  data
}: EdgeProps<WorkflowEdge>) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition
  });
  const edgeData = (data ?? {}) as WorkflowEdgeData;
  const isFilterEnabled = edgeData.filter?.isEnabled === true;

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} style={style} />
      <EdgeLabelRenderer>
        <button
          type="button"
          className={`edge-filter-trigger nodrag nopan ${isFilterEnabled ? "is-active" : ""}`}
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            edgeData.onOpenFilterPopover?.(id, {
              x: event.clientX,
              y: event.clientY
            });
          }}
          title="Baglanti filtresi"
          aria-label="Baglanti filtresi"
        >
          <FunnelIcon />
        </button>
      </EdgeLabelRenderer>
    </>
  );
}
