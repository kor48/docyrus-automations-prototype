import type { WorkflowEdge, WorkflowNode } from "../model/types";

export interface MdrAuditEvent {
  id: string;
  at: string;
  instanceId: string;
  type: string;
  message: string;
  nodeId?: string;
  assignee?: string;
  status?: string;
}

export interface MdrRunInstanceState {
  id: string;
  status: "running" | "waiting" | "completed" | "failed";
  startedAt: string;
  lastActivityAt: string;
  currentNodeId?: string;
  currentNodeTitle?: string;
  waitingSince?: string;
  assignee?: string;
}

interface InspectorPanelProps {
  selectedNodes: WorkflowNode[];
  selectedEdges: WorkflowEdge[];
  mdrAuditEvents: MdrAuditEvent[];
  mdrRunInstances: MdrRunInstanceState[];
}

function toRelativeTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const diffMs = Date.now() - date.getTime();
  if (diffMs < 60_000) {
    return `${Math.max(0, Math.floor(diffMs / 1000))}s`;
  }
  if (diffMs < 3_600_000) {
    return `${Math.floor(diffMs / 60_000)}m`;
  }
  return `${Math.floor(diffMs / 3_600_000)}h`;
}

export default function InspectorPanel({
  selectedNodes,
  selectedEdges,
  mdrAuditEvents,
  mdrRunInstances
}: InspectorPanelProps) {
  const primaryNode = selectedNodes[0];
  const primaryEdge = selectedEdges[0];
  const recentAuditEvents = mdrAuditEvents.slice(0, 12);

  return (
    <aside className="inspector-panel">
      <header className="panel-title-wrap">
        <h2 className="panel-title">Inspector</h2>
        <p className="panel-subtitle">Selection and execution summary</p>
      </header>

      <section className="inspector-summary">
        <div>
          <span className="label">Selected Nodes</span>
          <strong>{selectedNodes.length}</strong>
        </div>
        <div>
          <span className="label">Selected Edges</span>
          <strong>{selectedEdges.length}</strong>
        </div>
      </section>

      {primaryNode ? (
        <section className="inspector-card">
          <h3>Active Node</h3>
          <p className="inspector-title">{primaryNode.data.title}</p>
          <p className="inspector-meta">Kind: {primaryNode.data.kind}</p>
          <p className="inspector-meta">
            Position: {Math.round(primaryNode.position.x)} x {Math.round(primaryNode.position.y)}
          </p>
          <p className="inspector-meta">Options pop-up opens next to the selected node.</p>
        </section>
      ) : null}

      {primaryEdge ? (
        <section className="inspector-card">
          <h3>Active Edge</h3>
          <p className="inspector-title">{primaryEdge.id}</p>
          <p className="inspector-meta">
            {primaryEdge.source} {"->"} {primaryEdge.target}
          </p>
        </section>
      ) : null}

      {!primaryNode && !primaryEdge ? (
        <section className="inspector-empty">
          <p>Select a node to open options near that node.</p>
        </section>
      ) : null}

      <section className="inspector-card">
        <h3>Live MDR Runs</h3>
        {mdrRunInstances.length > 0 ? (
          <ul className="inspector-list">
            {mdrRunInstances.map((instance) => (
              <li key={instance.id} className="inspector-list-item">
                <p className="inspector-title">{instance.currentNodeTitle ?? "Flow Running"}</p>
                <p className="inspector-meta">
                  {instance.status.toUpperCase()} · {toRelativeTime(instance.lastActivityAt)} ago
                </p>
                {instance.assignee ? (
                  <p className="inspector-meta">Assignee: {instance.assignee}</p>
                ) : null}
                {instance.waitingSince ? (
                  <p className="inspector-meta">
                    Waiting for {toRelativeTime(instance.waitingSince)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="inspector-meta">No active MDR instance.</p>
        )}
      </section>

      <section className="inspector-card">
        <h3>Audit Stream</h3>
        {recentAuditEvents.length > 0 ? (
          <ul className="inspector-list">
            {recentAuditEvents.map((event) => (
              <li key={event.id} className="inspector-list-item">
                <p className="inspector-title">{event.message}</p>
                <p className="inspector-meta">
                  {event.type} · {toRelativeTime(event.at)} ago
                </p>
                {event.assignee ? (
                  <p className="inspector-meta">Actor: {event.assignee}</p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="inspector-meta">No audit events yet.</p>
        )}
      </section>
    </aside>
  );
}
