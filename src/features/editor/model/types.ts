import type { Edge, Node, XYPosition } from "@xyflow/react";

export type WorkflowNodeKind =
  | "trigger"
  | "http"
  | "filter"
  | "integration"
  | "router"
  | "crm"
  | "code"
  | "ai"
  | "wait"
  | "mdr_form"
  | "mdr_form_step"
  | "mdr_approval"
  | "mdr_notification";
export type CrmNodeOperation = "read" | "write";
export type CrmNodeResourceType = "datasource" | "template";
export type TenantTemplateType = "mail" | "offer" | "message" | "document" | "generic";
export type WaitNodeMode = "duration" | "condition" | "event";
export type WaitDurationUnit = "seconds" | "minutes" | "hours" | "days";
export type WaitConditionOperator = "equals" | "not_equals" | "contains" | "exists" | "gt" | "lt";
export type NodeErrorPolicy = "stop" | "continue" | "fallback";
export type MdrApprovalMode = "sequential" | "parallel";
export type MdrApprovalTimeoutAction = "escalate" | "auto_reject" | "continue_with_warning";
export type MdrNotificationChannel = "push" | "email" | "integration";
export type MdrApprovalAssigneeMode = "role" | "user" | "mixed";
export type EdgeFilterOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "starts_with"
  | "ends_with"
  | "gt"
  | "lt"
  | "exists";

export interface WorkflowNodeData extends Record<string, unknown> {
  kind: WorkflowNodeKind;
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  runStatus?: "idle" | "running" | "success" | "error";
  integrationKey?: string;
  crmResourceType?: CrmNodeResourceType;
  crmTenantId?: string;
  crmAppId?: string;
  crmAppSlug?: string;
  crmAppName?: string;
  crmDataSourceId?: string;
  crmDataSourceSlug?: string;
  crmDataSourceAppSlug?: string;
  crmTemplateId?: string;
  crmTemplateName?: string;
  crmTemplateSlug?: string;
  crmTemplateType?: TenantTemplateType;
  crmOperation?: CrmNodeOperation;
  codeScript?: string;
  codePrompt?: string;
  aiModel?: string;
  aiSystemPrompt?: string;
  aiOutputSchema?: string;
  aiTemperature?: number;
  waitMode?: WaitNodeMode;
  waitDurationValue?: number;
  waitDurationUnit?: WaitDurationUnit;
  waitConditionOperator?: WaitConditionOperator;
  waitExpectedValue?: string;
  waitEventName?: string;
  waitEventTimeoutSeconds?: number;
  errorPolicy?: NodeErrorPolicy;
  maxRetries?: number;
  retryDelayMs?: number;
  fallbackOutputJson?: string;
  lastErrorMessage?: string;
  hasOutputIndicator?: boolean;
  autoConnectSignal?: "source" | "target";
  connectionWarning?: string;
  mdrFormId?: string;
  mdrFormName?: string;
  mdrFormSlug?: string;
  mdrFormStepId?: string;
  mdrFormStepName?: string;
  mdrApprovalMode?: MdrApprovalMode;
  mdrApprovalAssigneeMode?: MdrApprovalAssigneeMode;
  mdrApprovalRoles?: string[];
  mdrApprovalUsers?: string[];
  mdrApprovalFormId?: string;
  mdrApprovalFormName?: string;
  mdrApprovalFormSlug?: string;
  mdrApprovalMinApprovals?: number;
  mdrApprovalSlaMinutes?: number;
  mdrApprovalTimeoutAction?: MdrApprovalTimeoutAction;
  mdrNotificationChannels?: MdrNotificationChannel[];
}

export type WorkflowNode = Node<WorkflowNodeData, "makeStyleNode">;
export interface EdgeFilterConfig {
  isEnabled: boolean;
  sourcePath: string;
  operator: EdgeFilterOperator;
  value: string;
  priority: number;
}

export interface WorkflowEdgeData extends Record<string, unknown> {
  filter?: EdgeFilterConfig;
  onOpenFilterPopover?: (edgeId: string, clientPoint?: ClientPoint) => void;
}

export type WorkflowEdge = Edge<WorkflowEdgeData, "filterEdge" | "smoothstep">;

export interface NodeTemplate {
  kind: WorkflowNodeKind;
  label: string;
  description: string;
  color: string;
  icon: string;
}

export interface IntegrationOption {
  key: string;
  label: string;
  description: string;
  color: string;
  icon: string;
}

export interface TenantDataSourceOption {
  tenantId: string;
  dataSourceId: string;
  name: string;
  appSlug: string;
  dataSourceSlug: string;
  description?: string;
}

export interface TenantOption {
  id: string;
  name: string;
  slug: string;
}

export interface TenantAppOption {
  id: string;
  tenantId: string;
  name: string;
  slug: string;
  type: "external-app" | "inline-app";
  description?: string;
}

export interface TenantDataSourceFieldOption {
  label: string;
  slug: string;
  type: string;
}

export interface TenantTemplateVariableOption {
  key: string;
  label: string;
  type: string;
  required?: boolean;
  description?: string;
  sample?: string;
}

export interface TenantTemplateOption {
  tenantId: string;
  templateId: string;
  name: string;
  slug: string;
  templateType: TenantTemplateType;
  description?: string;
  subjectTemplate?: string;
  bodyTemplate: string;
  variables: TenantTemplateVariableOption[];
}

export interface ClientPoint {
  x: number;
  y: number;
}

export type FlowPosition = XYPosition;
