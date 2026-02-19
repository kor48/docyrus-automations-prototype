import type {
  WorkflowEdge,
  WorkflowNode
} from "../../editor/model/types";

export type MdrStatus = "draft" | "published" | "archived";
export type MdrRunStatus =
  | "pending"
  | "running"
  | "approved"
  | "rejected"
  | "waiting"
  | "completed"
  | "failed";

export type MdrFieldSourceKind =
  | "text"
  | "static_table"
  | "datasource_field"
  | "integration_field";

export type MdrRuleOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "starts_with"
  | "ends_with"
  | "gt"
  | "lt"
  | "exists";

export type MdrRuleAction = "show" | "hide" | "require" | "readonly";
export type MdrApprovalMode = "sequential" | "parallel";
export type MdrNotificationChannel = "push" | "email" | "integration";
export type MdrApprovalTimeoutAction = "escalate" | "auto_reject" | "continue_with_warning";

export interface MdrPublishConfig {
  title: string;
  description: string;
  accessMode: "public_demo";
  publishedAt?: string;
}

export interface MdrFlowDefinition {
  id: string;
  name: string;
  slug: string;
  status: MdrStatus;
  version: number;
  graph: { nodes: WorkflowNode[]; edges: WorkflowEdge[] };
  formSteps: MdrFormStep[];
  publish?: MdrPublishConfig;
  createdAt: string;
  updatedAt: string;
}

export interface MdrFormStep {
  id: string;
  name: string;
  order: number;
  allowedRoles: string[];
  fields: MdrFormField[];
  rules: MdrVisibilityRule[];
}

export interface MdrFormField {
  id: string;
  key: string;
  label: string;
  type: string;
  sourceKind: MdrFieldSourceKind;
  sourceRef?: Record<string, string>;
  required: boolean;
  readonly: boolean;
  defaultValue?: unknown;
  staticTableColumns?: string[];
  staticTableRows?: Array<Record<string, unknown>>;
}

export interface MdrVisibilityRule {
  id: string;
  whenPath: string;
  operator: MdrRuleOperator;
  value: string;
  action: MdrRuleAction;
  targetFieldKey: string;
  roles?: string[];
}

export interface MdrStepState {
  stepId: string;
  stepName: string;
  status: MdrRunStatus;
  startedAt: string;
  endedAt?: string;
  nodeId?: string;
  detail?: string;
}

export interface MdrRunInstance {
  id: string;
  mdrId: string;
  status: MdrRunStatus;
  startedAt: string;
  endedAt?: string;
  stepStates: MdrStepState[];
  events: MdrLogEvent[];
}

export interface MdrLogEvent {
  id: string;
  at: string;
  type: string;
  nodeId?: string;
  stepId?: string;
  channel?: MdrNotificationChannel;
  message: string;
  payload?: Record<string, unknown>;
}

export interface ResolvedMdrFieldView {
  id: string;
  key: string;
  label: string;
  type: string;
  sourceKind: MdrFieldSourceKind;
  sourceRef?: Record<string, string>;
  required: boolean;
  readonly: boolean;
  visible: boolean;
  defaultValue?: unknown;
  staticTableColumns?: string[];
  staticTableRows?: Array<Record<string, unknown>>;
}

export interface SimulateMdrRunOptions {
  actorRole?: string;
  input?: Record<string, unknown>;
}

export const DEMO_ROLE_OPTIONS = [
  "Requester",
  "Team Lead",
  "Finance",
  "Procurement",
  "Admin"
] as const;

export type DemoRole = (typeof DEMO_ROLE_OPTIONS)[number];
