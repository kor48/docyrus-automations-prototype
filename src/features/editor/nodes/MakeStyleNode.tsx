import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { WorkflowNode } from "../model/types";

export default function MakeStyleNode({ data, selected }: NodeProps<WorkflowNode>) {
  const variantClass =
    data.kind === "trigger" ? "make-node--trigger" : data.kind === "router" ? "make-node--router" : "";
  const runStatus = data.runStatus ?? "idle";
  const autoConnectSignal = data.autoConnectSignal === "source" || data.autoConnectSignal === "target"
    ? data.autoConnectSignal
    : undefined;
  const connectionWarning = typeof data.connectionWarning === "string" ? data.connectionWarning : undefined;
  const hasOutputIndicator = data.hasOutputIndicator === true;
  const lastErrorMessage = typeof data.lastErrorMessage === "string" ? data.lastErrorMessage : undefined;

  return (
    <div className={`make-node ${variantClass} ${selected ? "is-selected" : ""}`}>
      <Handle
        className={`make-node-handle is-input ${autoConnectSignal === "target" ? "is-signal" : ""}`}
        type="target"
        id="in"
        position={Position.Left}
      />
      <div className="make-node-body">
        <span className="make-node-icon" style={{ backgroundColor: data.color }}>
          {data.icon}
        </span>
        <div className="make-node-copy">
          <strong>{data.title}</strong>
          <span>{data.subtitle}</span>
          {data.kind === "trigger" ? <em className="make-node-tag">Event Start</em> : null}
          {data.kind === "router" ? <em className="make-node-tag">Branching</em> : null}
          {data.kind === "mdr_form" ? <em className="make-node-tag">Form Context</em> : null}
          {data.kind === "mdr_approval" ? <em className="make-node-tag">Decision</em> : null}
        </div>
      </div>
      {data.kind === "router" ? <div className="make-node-router-bar" aria-hidden="true" /> : null}
      {runStatus !== "idle" ? (
        <span
          className={`make-node-run-status ${
            runStatus === "running" ? "is-running" : runStatus === "error" ? "is-error" : "is-success"
          }`}
          title={
            runStatus === "running"
              ? "Running"
              : runStatus === "error"
                ? lastErrorMessage ?? "Node failed"
                : "Ran successfully"
          }
        >
          {runStatus === "running" ? "..." : runStatus === "error" ? "!" : "✓"}
        </span>
      ) : null}
      {connectionWarning ? (
        <span
          className="make-node-warning"
          aria-label={connectionWarning}
          data-tooltip={connectionWarning}
        >
          !
        </span>
      ) : null}
      {hasOutputIndicator ? (
        <button
          type="button"
          className="make-node-output-indicator"
          title="Node output JSON"
          aria-label="Node output JSON"
        >
          {"{}"}
        </button>
      ) : null}
      <Handle
        className={`make-node-handle is-output ${autoConnectSignal === "source" ? "is-signal" : ""}`}
        type="source"
        id="out"
        position={Position.Right}
      />
    </div>
  );
}
