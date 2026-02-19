import type { DragEvent } from "react";
import { nodeTemplates } from "../model/nodeTemplates";
import type { WorkflowNodeKind } from "../model/types";

const DRAG_TYPE = "application/x-workflow-node-kind";
const HIDDEN_NODE_KINDS = new Set<WorkflowNodeKind>(["mdr_form_step", "mdr_notification"]);

function onDragStart(event: DragEvent<HTMLButtonElement>, kind: WorkflowNodeKind) {
  event.dataTransfer.setData(DRAG_TYPE, kind);
  event.dataTransfer.effectAllowed = "move";
}

export function getDragType() {
  return DRAG_TYPE;
}

export default function NodePalette() {
  return (
    <aside className="palette-panel">
      <header className="panel-title-wrap">
        <h2 className="panel-title">Modules</h2>
        <p className="panel-subtitle">Drag onto canvas</p>
      </header>
      <ul className="palette-list" aria-label="Node palette">
        {nodeTemplates.filter((template) => !HIDDEN_NODE_KINDS.has(template.kind)).map((template) => (
          <li key={template.kind}>
            <button
              type="button"
              className="palette-item"
              draggable
              onDragStart={(event) => onDragStart(event, template.kind)}
            >
              <span className="palette-icon" style={{ backgroundColor: template.color }}>
                {template.icon}
              </span>
              <span className="palette-copy">
                <span className="palette-name">{template.label}</span>
                <span className="palette-description">{template.description}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
