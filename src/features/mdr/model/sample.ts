import { createDefaultEdgeFilterConfig } from "../../editor/model/graphUtils";
import { createNodeFromTemplate } from "../../editor/model/nodeFactory";
import { getNodeTemplate } from "../../editor/model/nodeTemplates";
import type { WorkflowEdge, WorkflowNode } from "../../editor/model/types";
import type { MdrFlowDefinition, MdrFormStep } from "./types";

function idPrefix(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function buildBaseSteps(): MdrFormStep[] {
  return [
    {
      id: "requester_info",
      name: "Requester Info",
      order: 1,
      allowedRoles: ["Requester", "Admin"],
      fields: [
        {
          id: idPrefix("mdr_field"),
          key: "request_title",
          label: "Request Title",
          type: "text",
          sourceKind: "text",
          required: true,
          readonly: false,
          defaultValue: ""
        },
        {
          id: idPrefix("mdr_field"),
          key: "request_reason",
          label: "Reason",
          type: "textarea",
          sourceKind: "text",
          required: true,
          readonly: false,
          defaultValue: ""
        }
      ],
      rules: []
    },
    {
      id: "approval_context",
      name: "Approval Context",
      order: 2,
      allowedRoles: ["Team Lead", "Finance", "Procurement", "Admin"],
      fields: [
        {
          id: idPrefix("mdr_field"),
          key: "cost_center",
          label: "Cost Center",
          type: "text",
          sourceKind: "datasource_field",
          sourceRef: {
            tenant: "default",
            datasource: "cost_centers",
            field: "name"
          },
          required: false,
          readonly: false,
          defaultValue: ""
        }
      ],
      rules: []
    }
  ];
}

function buildDefaultGraph(): { nodes: WorkflowNode[]; edges: WorkflowEdge[] } {
  const triggerNode = createNodeFromTemplate(getNodeTemplate("trigger"), {
    x: 100,
    y: 180
  });
  const formStepNode = createNodeFromTemplate(getNodeTemplate("mdr_form_step"), {
    x: 400,
    y: 180
  });
  formStepNode.data.mdrFormStepId = "requester_info";
  formStepNode.data.mdrFormStepName = "Requester Info";
  formStepNode.data.subtitle = "Form step: Requester Info";

  const approvalNode = createNodeFromTemplate(getNodeTemplate("mdr_approval"), {
    x: 700,
    y: 180
  });
  approvalNode.data.mdrApprovalMode = "sequential";
  approvalNode.data.mdrApprovalRoles = ["Team Lead", "Finance"];
  approvalNode.data.mdrApprovalMinApprovals = 1;
  approvalNode.data.mdrApprovalSlaMinutes = 120;
  approvalNode.data.mdrApprovalTimeoutAction = "continue_with_warning";

  const notificationNode = createNodeFromTemplate(getNodeTemplate("mdr_notification"), {
    x: 1000,
    y: 180
  });
  notificationNode.data.mdrNotificationChannels = ["push", "email"];

  const makeEdge = (sourceNodeId: string, targetNodeId: string): WorkflowEdge => ({
    id: idPrefix("edge"),
    source: sourceNodeId,
    sourceHandle: "out",
    target: targetNodeId,
    targetHandle: "in",
    type: "filterEdge",
    animated: false,
    selectable: true,
    data: {
      filter: createDefaultEdgeFilterConfig()
    }
  });

  return {
    nodes: [triggerNode, formStepNode, approvalNode, notificationNode],
    edges: [
      makeEdge(triggerNode.id, formStepNode.id),
      makeEdge(formStepNode.id, approvalNode.id),
      makeEdge(approvalNode.id, notificationNode.id)
    ]
  };
}

export function createDefaultMdrFlow(name: string): MdrFlowDefinition {
  const trimmedName = name.trim() || "Untitled MDR";
  const now = new Date().toISOString();

  return {
    id: idPrefix("mdr"),
    name: trimmedName,
    slug: toSlug(trimmedName),
    status: "draft",
    version: 1,
    graph: buildDefaultGraph(),
    formSteps: buildBaseSteps(),
    publish: {
      title: trimmedName,
      description: "",
      accessMode: "public_demo"
    },
    createdAt: now,
    updatedAt: now
  };
}

export function duplicateMdrFlow(flow: MdrFlowDefinition): MdrFlowDefinition {
  const now = new Date().toISOString();
  const cloned = structuredClone(flow);
  const nextName = `${flow.name} Copy`;
  cloned.id = idPrefix("mdr");
  cloned.name = nextName;
  cloned.slug = toSlug(nextName);
  cloned.status = "draft";
  cloned.version = 1;
  cloned.createdAt = now;
  cloned.updatedAt = now;
  if (cloned.publish) {
    cloned.publish.publishedAt = undefined;
    cloned.publish.title = nextName;
  }

  return cloned;
}
