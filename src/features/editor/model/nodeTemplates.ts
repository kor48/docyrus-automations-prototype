import type { NodeTemplate, WorkflowNodeKind } from "./types";

const nodeTemplateByKind: Record<WorkflowNodeKind, NodeTemplate> = {
  trigger: {
    kind: "trigger",
    label: "Trigger",
    description: "Starts a workflow from an incoming event",
    color: "#10b981",
    icon: "TG"
  },
  integration: {
    kind: "integration",
    label: "Integration",
    description: "Pick and configure an external service",
    color: "#7c3aed",
    icon: "IN"
  },
  router: {
    kind: "router",
    label: "Router",
    description: "Routes data into multiple branches",
    color: "#0ea5a4",
    icon: "RT"
  },
  http: {
    kind: "http",
    label: "HTTP",
    description: "Sends a request to external APIs",
    color: "#3b82f6",
    icon: "HT"
  },
  filter: {
    kind: "filter",
    label: "Filter",
    description: "Evaluates data before routing",
    color: "#f59e0b",
    icon: "FL"
  },
  crm: {
    kind: "crm",
    label: "Docyrus API",
    description: "Choose a tenant datasource to operate on",
    color: "#db2777",
    icon: "CM"
  },
  code: {
    kind: "code",
    label: "Code Execution",
    description: "Run small JS transformers on incoming data",
    color: "#2563eb",
    icon: "JS"
  },
  ai: {
    kind: "ai",
    label: "AI",
    description: "Run a model with prompt and schema constraints",
    color: "#0f766e",
    icon: "AI"
  },
  wait: {
    kind: "wait",
    label: "Wait",
    description: "Pause flow by duration, condition, or incoming event",
    color: "#64748b",
    icon: "WT"
  },
  mdr_form: {
    kind: "mdr_form",
    label: "MDR Form",
    description: "Select a saved MDR form and pass it into approval flow",
    color: "#0d9488",
    icon: "FM"
  },
  mdr_form_step: {
    kind: "mdr_form_step",
    label: "MDR Form Step",
    description: "Renders and submits a masterdata form step",
    color: "#0d9488",
    icon: "MF"
  },
  mdr_approval: {
    kind: "mdr_approval",
    label: "MDR Approval",
    description: "Sequential or parallel approval with SLA",
    color: "#ea580c",
    icon: "AP"
  },
  mdr_notification: {
    kind: "mdr_notification",
    label: "MDR Notification",
    description: "Send push/email/integration notifications",
    color: "#7c3aed",
    icon: "NT"
  }
};

export const nodeTemplates = Object.values(nodeTemplateByKind);

export function getNodeTemplate(kind: WorkflowNodeKind): NodeTemplate {
  return nodeTemplateByKind[kind];
}
