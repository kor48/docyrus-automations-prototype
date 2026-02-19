import { useMemo, useState } from "react";
import { createNodeFromTemplate } from "../../editor/model/nodeFactory";
import { getNodeTemplate, nodeTemplates } from "../../editor/model/nodeTemplates";
import { buildExecutionOrder } from "../../editor/model/runOrder";
import type {
  MdrApprovalMode,
  MdrApprovalTimeoutAction,
  MdrNotificationChannel,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeKind
} from "../../editor/model/types";
import type { MdrFlowDefinition } from "../model/types";

interface MdrFlowDesignerProps {
  flow: MdrFlowDefinition;
  formStepOptions: Array<{ id: string; name: string }>;
  roleOptions: string[];
  onChange: (nextFlow: MdrFlowDefinition) => void;
}

function buildId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function edgeExists(edges: WorkflowEdge[], sourceId: string, targetId: string): boolean {
  return edges.some((edge) => edge.source === sourceId && edge.target === targetId);
}

function nextNodePosition(nodes: WorkflowNode[]) {
  const rightMost = nodes.reduce((acc, node) => Math.max(acc, node.position.x), 80);
  return {
    x: rightMost + 250,
    y: 180
  };
}

export default function MdrFlowDesigner({
  flow,
  formStepOptions,
  roleOptions,
  onChange
}: MdrFlowDesignerProps) {
  const [nodeKindToAdd, setNodeKindToAdd] = useState<WorkflowNodeKind>("mdr_form_step");
  const [edgeSourceId, setEdgeSourceId] = useState<string>(flow.graph.nodes[0]?.id ?? "");
  const [edgeTargetId, setEdgeTargetId] = useState<string>(flow.graph.nodes[1]?.id ?? "");

  const nodeById = useMemo(
    () => new Map(flow.graph.nodes.map((node) => [node.id, node])),
    [flow.graph.nodes]
  );

  const orderedNodeIds = useMemo(
    () => buildExecutionOrder(flow.graph.nodes, flow.graph.edges),
    [flow.graph.edges, flow.graph.nodes]
  );

  const orderedNodes = useMemo(
    () => orderedNodeIds.map((nodeId) => nodeById.get(nodeId)).filter(Boolean) as WorkflowNode[],
    [nodeById, orderedNodeIds]
  );

  const commitGraph = (nodes: WorkflowNode[], edges: WorkflowEdge[]) => {
    onChange({
      ...flow,
      updatedAt: new Date().toISOString(),
      graph: {
        nodes,
        edges
      }
    });
  };

  const handleAddNode = () => {
    const template = getNodeTemplate(nodeKindToAdd);
    const node = createNodeFromTemplate(template, nextNodePosition(flow.graph.nodes));

    if (nodeKindToAdd === "mdr_form_step") {
      node.data.mdrFormStepId = formStepOptions[0]?.id ?? "";
      node.data.mdrFormStepName = formStepOptions[0]?.name ?? "";
      node.data.subtitle = formStepOptions[0]?.name
        ? `Form step: ${formStepOptions[0].name}`
        : "Select form step";
    }
    if (nodeKindToAdd === "mdr_approval") {
      node.data.mdrApprovalMode = "sequential";
      node.data.mdrApprovalRoles = ["Team Lead"];
      node.data.mdrApprovalMinApprovals = 1;
      node.data.mdrApprovalSlaMinutes = 60;
      node.data.mdrApprovalTimeoutAction = "continue_with_warning";
    }
    if (nodeKindToAdd === "mdr_notification") {
      node.data.mdrNotificationChannels = ["push"];
    }

    const nextNodes = [...flow.graph.nodes, node];
    commitGraph(nextNodes, flow.graph.edges);
  };

  const updateNode = (nodeId: string, updater: (node: WorkflowNode) => WorkflowNode) => {
    commitGraph(
      flow.graph.nodes.map((node) => (node.id === nodeId ? updater(node) : node)),
      flow.graph.edges
    );
  };

  const removeNode = (nodeId: string) => {
    commitGraph(
      flow.graph.nodes.filter((node) => node.id !== nodeId),
      flow.graph.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId)
    );
  };

  const addEdge = () => {
    if (!edgeSourceId || !edgeTargetId || edgeSourceId === edgeTargetId) {
      return;
    }

    if (!nodeById.has(edgeSourceId) || !nodeById.has(edgeTargetId)) {
      return;
    }

    if (edgeExists(flow.graph.edges, edgeSourceId, edgeTargetId)) {
      return;
    }

    const nextEdge: WorkflowEdge = {
      id: buildId("mdr_edge"),
      source: edgeSourceId,
      target: edgeTargetId,
      sourceHandle: "out",
      targetHandle: "in",
      type: "filterEdge",
      animated: false,
      selectable: true,
      data: {
        filter: {
          isEnabled: false,
          sourcePath: "",
          operator: "equals",
          value: "",
          priority: 1
        }
      }
    };

    commitGraph(flow.graph.nodes, [...flow.graph.edges, nextEdge]);
  };

  return (
    <section className="mdr-card mdr-flow-designer">
      <header className="mdr-flow-designer-header">
        <div>
          <h3>Flow Tasarimi</h3>
          <p>Shared automation graph + MDR specific nodes</p>
        </div>
      </header>

      <div className="mdr-subsection">
        <h4>Node Ekle</h4>
        <div className="mdr-inline-row">
          <select
            className="mdr-input"
            value={nodeKindToAdd}
            onChange={(event) => setNodeKindToAdd(event.target.value as WorkflowNodeKind)}
          >
            {nodeTemplates.map((template) => (
              <option key={template.kind} value={template.kind}>
                {template.label}
              </option>
            ))}
          </select>
          <button type="button" onClick={handleAddNode}>
            Node Ekle
          </button>
        </div>
      </div>

      <div className="mdr-subsection">
        <h4>Nodes</h4>
        <div className="mdr-node-list">
          {orderedNodes.map((node) => (
            <article key={node.id} className="mdr-node-card">
              <div className="mdr-node-head">
                <div>
                  <strong>{node.data.title}</strong>
                  <small>{node.data.kind}</small>
                </div>
                <button type="button" className="danger" onClick={() => removeNode(node.id)}>
                  Sil
                </button>
              </div>

              {node.data.kind === "mdr_form_step" ? (
                <div className="mdr-inline-row">
                  <select
                    className="mdr-input"
                    value={typeof node.data.mdrFormStepId === "string" ? node.data.mdrFormStepId : ""}
                    onChange={(event) => {
                      const selectedStep =
                        formStepOptions.find((stepOption) => stepOption.id === event.target.value) ?? null;
                      updateNode(node.id, (currentNode) => ({
                        ...currentNode,
                        data: {
                          ...currentNode.data,
                          mdrFormStepId: event.target.value,
                          mdrFormStepName: selectedStep?.name ?? "",
                          subtitle: selectedStep ? `Form step: ${selectedStep.name}` : "Select form step"
                        }
                      }));
                    }}
                  >
                    <option value="">Select step</option>
                    {formStepOptions.map((stepOption) => (
                      <option key={stepOption.id} value={stepOption.id}>
                        {stepOption.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {node.data.kind === "mdr_approval" ? (
                <div className="mdr-node-config-grid">
                  <select
                    className="mdr-input"
                    value={node.data.mdrApprovalMode === "parallel" ? "parallel" : "sequential"}
                    onChange={(event) => {
                      updateNode(node.id, (currentNode) => ({
                        ...currentNode,
                        data: {
                          ...currentNode.data,
                          mdrApprovalMode: event.target.value as MdrApprovalMode
                        }
                      }));
                    }}
                  >
                    <option value="sequential">Sequential</option>
                    <option value="parallel">Parallel</option>
                  </select>
                  <input
                    className="mdr-input"
                    type="number"
                    min={1}
                    max={20}
                    value={
                      typeof node.data.mdrApprovalMinApprovals === "number"
                        ? node.data.mdrApprovalMinApprovals
                        : 1
                    }
                    onChange={(event) => {
                      updateNode(node.id, (currentNode) => ({
                        ...currentNode,
                        data: {
                          ...currentNode.data,
                          mdrApprovalMinApprovals: Math.max(1, Number(event.target.value) || 1)
                        }
                      }));
                    }}
                  />
                  <input
                    className="mdr-input"
                    type="number"
                    min={1}
                    max={10080}
                    value={
                      typeof node.data.mdrApprovalSlaMinutes === "number"
                        ? node.data.mdrApprovalSlaMinutes
                        : 60
                    }
                    onChange={(event) => {
                      updateNode(node.id, (currentNode) => ({
                        ...currentNode,
                        data: {
                          ...currentNode.data,
                          mdrApprovalSlaMinutes: Math.max(1, Number(event.target.value) || 1)
                        }
                      }));
                    }}
                  />
                  <select
                    className="mdr-input"
                    value={
                      node.data.mdrApprovalTimeoutAction === "escalate" ||
                      node.data.mdrApprovalTimeoutAction === "auto_reject"
                        ? node.data.mdrApprovalTimeoutAction
                        : "continue_with_warning"
                    }
                    onChange={(event) => {
                      updateNode(node.id, (currentNode) => ({
                        ...currentNode,
                        data: {
                          ...currentNode.data,
                          mdrApprovalTimeoutAction: event.target.value as MdrApprovalTimeoutAction
                        }
                      }));
                    }}
                  >
                    <option value="continue_with_warning">continue_with_warning</option>
                    <option value="escalate">escalate</option>
                    <option value="auto_reject">auto_reject</option>
                  </select>
                  <label className="mdr-label">Roles</label>
                  <div className="mdr-role-row">
                    {roleOptions.map((roleOption) => {
                      const selectedRoles = Array.isArray(node.data.mdrApprovalRoles)
                        ? node.data.mdrApprovalRoles
                        : [];
                      const isChecked = selectedRoles.includes(roleOption);
                      return (
                        <label key={roleOption} className="mdr-checkbox-item">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(event) => {
                              const nextRoles = event.target.checked
                                ? [...selectedRoles, roleOption]
                                : selectedRoles.filter((role) => role !== roleOption);

                              updateNode(node.id, (currentNode) => ({
                                ...currentNode,
                                data: {
                                  ...currentNode.data,
                                  mdrApprovalRoles: Array.from(new Set(nextRoles))
                                }
                              }));
                            }}
                          />
                          {roleOption}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {node.data.kind === "mdr_notification" ? (
                <div className="mdr-role-row">
                  {(["push", "email", "integration"] as MdrNotificationChannel[]).map((channelOption) => {
                    const selectedChannels = Array.isArray(node.data.mdrNotificationChannels)
                      ? node.data.mdrNotificationChannels
                      : [];
                    const isChecked = selectedChannels.includes(channelOption);
                    return (
                      <label key={channelOption} className="mdr-checkbox-item">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(event) => {
                            const nextChannels = event.target.checked
                              ? [...selectedChannels, channelOption]
                              : selectedChannels.filter((channel) => channel !== channelOption);

                            updateNode(node.id, (currentNode) => ({
                              ...currentNode,
                              data: {
                                ...currentNode.data,
                                mdrNotificationChannels: Array.from(new Set(nextChannels))
                              }
                            }));
                          }}
                        />
                        {channelOption}
                      </label>
                    );
                  })}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </div>

      <div className="mdr-subsection">
        <h4>Connections</h4>
        <div className="mdr-inline-row">
          <select
            className="mdr-input"
            value={edgeSourceId}
            onChange={(event) => setEdgeSourceId(event.target.value)}
          >
            <option value="">Source node</option>
            {flow.graph.nodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.data.title}
              </option>
            ))}
          </select>
          <select
            className="mdr-input"
            value={edgeTargetId}
            onChange={(event) => setEdgeTargetId(event.target.value)}
          >
            <option value="">Target node</option>
            {flow.graph.nodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.data.title}
              </option>
            ))}
          </select>
          <button type="button" onClick={addEdge}>
            Baglanti Ekle
          </button>
        </div>

        <div className="mdr-edge-list">
          {flow.graph.edges.length > 0 ? (
            flow.graph.edges.map((edge) => (
              <div key={edge.id} className="mdr-edge-item">
                <span>
                  {(nodeById.get(edge.source)?.data.title ?? edge.source) + " -> " +
                    (nodeById.get(edge.target)?.data.title ?? edge.target)}
                </span>
                <button
                  type="button"
                  className="danger"
                  onClick={() =>
                    commitGraph(
                      flow.graph.nodes,
                      flow.graph.edges.filter((currentEdge) => currentEdge.id !== edge.id)
                    )
                  }
                >
                  Sil
                </button>
              </div>
            ))
          ) : (
            <p className="mdr-muted">Baglanti yok.</p>
          )}
        </div>
      </div>
    </section>
  );
}
