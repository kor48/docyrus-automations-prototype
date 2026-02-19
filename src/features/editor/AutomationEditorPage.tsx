import {
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type NodeMouseHandler,
  type ReactFlowInstance
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AutomationCanvas from "./components/AutomationCanvas";
import InspectorPanel, {
  type MdrAuditEvent,
  type MdrRunInstanceState
} from "./components/InspectorPanel";
import MdrFormsModal from "./components/MdrFormsModal";
import TemplatesModal from "./components/TemplatesModal";
import NodeOptionsPopover, {
  type MappingInputFieldOption,
  type MappingNodeSourceOption
} from "./components/NodeOptionsPopover";
import NodePalette from "./components/NodePalette";
import TopToolbar from "./components/TopToolbar";
import {
  automationTemplates,
  createGraphFromAutomationTemplate,
  getAutomationTemplateById
} from "./model/automationTemplates";
import {
  getIntegrationEndpointOptions,
  runIntegrationEndpointMock,
  toColumnSlug,
  type IntegrationEndpointPreview
} from "./model/integrationCatalog";
import { buildWorkflowEdge, createDefaultEdgeFilterConfig } from "./model/graphUtils";
import { createNodeFromTemplate } from "./model/nodeFactory";
import { getIntegrationOption, integrationOptions } from "./model/integrationOptions";
import { getNodeTemplate } from "./model/nodeTemplates";
import { buildExecutionOrder } from "./model/runOrder";
import { createSeedEdges, createSeedNodes } from "./model/seedGraph";
import {
  defaultTenantId,
  findTenantAppBySlug,
  findTenantById,
  findTenantDataSourceById,
  findTenantTemplateById,
  getAppsByTenantId,
  getDataSourcesByTenantAndApp,
  getTemplateVariablesByTemplateId,
  getTemplatesByTenantId,
  getTenantDataSourceFields,
  renderTenantTemplateById,
  tenantOptions
} from "./model/tenantDataSources";
import type {
  ClientPoint,
  CrmNodeOperation,
  CrmNodeResourceType,
  MdrApprovalAssigneeMode,
  EdgeFilterConfig,
  EdgeFilterOperator,
  MdrApprovalMode,
  MdrApprovalTimeoutAction,
  MdrNotificationChannel,
  NodeErrorPolicy,
  TenantAppOption,
  TenantDataSourceFieldOption,
  TenantDataSourceOption,
  TenantTemplateOption,
  TenantTemplateVariableOption,
  WaitConditionOperator,
  WaitDurationUnit,
  WaitNodeMode,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeKind
} from "./model/types";
import "./styles/editor.css";

const EXTERNAL_APP_SLUG = "external_datasource";
const EXTERNAL_APP_ID = "external_datasource_app";
const AUTO_CONNECT_DISTANCE_PX = 190;
const MDR_FORMS_STORAGE_KEY = "mdr_forms_v2";

interface MdrFormOption {
  id: string;
  name: string;
  slug: string;
}

type MdrFieldSourceKind = "manual" | "crm_field" | "integration_field";

interface MdrFieldSourceConfig {
  manualDefaultValue?: string;
  staticOptions?: string[];
  crmTenantId?: string;
  crmAppSlug?: string;
  crmDataSourceId?: string;
  crmFieldSlug?: string;
  crmFieldLabel?: string;
  integrationKey?: string;
  integrationEndpointId?: string;
  integrationPath?: string;
}

interface MdrStoredFormField {
  id: string;
  key: string;
  label: string;
  type: string;
  required: boolean;
  sourceKind: MdrFieldSourceKind;
  sourceConfig: MdrFieldSourceConfig;
}

interface MdrStoredFormRecord {
  id: string;
  name: string;
  slug: string;
  fields: MdrStoredFormField[];
}

interface MdrApproverOption {
  id: string;
  name: string;
  role: string;
  email: string;
}

const MDR_APPROVER_OPTIONS: MdrApproverOption[] = [
  {
    id: "usr_lina",
    name: "Lina Yilmaz",
    role: "Team Lead",
    email: "lina@demo.local"
  },
  {
    id: "usr_can",
    name: "Can Aksoy",
    role: "Finance",
    email: "can@demo.local"
  },
  {
    id: "usr_elif",
    name: "Elif Kara",
    role: "Procurement",
    email: "elif@demo.local"
  },
  {
    id: "usr_kerem",
    name: "Kerem Demir",
    role: "Admin",
    email: "kerem@demo.local"
  }
];

function toMdrApproverDisplayName(userId: string): string {
  const matched = MDR_APPROVER_OPTIONS.find((option) => option.id === userId);
  return matched ? matched.name : userId;
}

function summarizeMdrAssigneeList(values: string[]): string {
  if (values.length === 0) {
    return "none";
  }

  const visible = values.slice(0, 2).join(", ");
  const remaining = values.length - 2;
  if (remaining > 0) {
    return `${visible} +${remaining}`;
  }

  return visible;
}

function buildMdrApprovalSubtitle(
  mode: MdrApprovalMode,
  assigneeMode: MdrApprovalAssigneeMode,
  roles: string[],
  users: string[],
  formName: string
): string {
  const modeLabel = mode === "parallel" ? "Parallel" : "Sequential";
  const userNames = users.map(toMdrApproverDisplayName);
  const assigneeSummary =
    assigneeMode === "role"
      ? `Roles: ${summarizeMdrAssigneeList(roles)}`
      : assigneeMode === "user"
        ? `People: ${summarizeMdrAssigneeList(userNames)}`
        : `Roles+People: ${summarizeMdrAssigneeList([...roles, ...userNames])}`;
  const formSummary = formName.trim().length > 0 ? formName : "upstream";
  return `${modeLabel} • ${assigneeSummary} • Form: ${formSummary}`;
}

function loadMdrFormOptionsFromStorage(): MdrFormOption[] {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return [];
  }

  try {
    const rawValue = window.localStorage.getItem(MDR_FORMS_STORAGE_KEY);
    if (!rawValue) {
      return [];
    }

    return loadMdrFormRecordsFromStorage()
      .map((item) => ({
        id: item.id,
        name: item.name,
        slug: item.slug
      }))
      .filter((item) => item.id.trim().length > 0 && item.name.trim().length > 0);
  } catch {
    return [];
  }
}

function toMdrFieldSourceKind(value: unknown): MdrFieldSourceKind {
  if (value === "crm_field" || value === "integration_field") {
    return value;
  }

  return "manual";
}

function toMdrFieldKey(value: string): string {
  const normalized = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return normalized || "field";
}

function normalizeMdrFieldSourceConfig(value: unknown): MdrFieldSourceConfig {
  if (!value || typeof value !== "object") {
    return {};
  }

  const raw = value as Record<string, unknown>;
  const staticOptions = Array.isArray(raw.staticOptions)
    ? raw.staticOptions.filter((option): option is string => typeof option === "string")
    : undefined;
  return {
    manualDefaultValue:
      typeof raw.manualDefaultValue === "string" ? raw.manualDefaultValue : undefined,
    staticOptions,
    crmTenantId: typeof raw.crmTenantId === "string" ? raw.crmTenantId : undefined,
    crmAppSlug: typeof raw.crmAppSlug === "string" ? raw.crmAppSlug : undefined,
    crmDataSourceId:
      typeof raw.crmDataSourceId === "string" ? raw.crmDataSourceId : undefined,
    crmFieldSlug: typeof raw.crmFieldSlug === "string" ? raw.crmFieldSlug : undefined,
    crmFieldLabel: typeof raw.crmFieldLabel === "string" ? raw.crmFieldLabel : undefined,
    integrationKey:
      typeof raw.integrationKey === "string" ? raw.integrationKey : undefined,
    integrationEndpointId:
      typeof raw.integrationEndpointId === "string"
        ? raw.integrationEndpointId
        : undefined,
    integrationPath:
      typeof raw.integrationPath === "string" ? raw.integrationPath : undefined
  };
}

function normalizeMdrStoredFormField(value: unknown, index: number): MdrStoredFormField {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const label =
    typeof raw.label === "string" && raw.label.trim().length > 0
      ? raw.label
      : `Field ${index + 1}`;
  const fallbackKey = toMdrFieldKey(label);
  const normalizedType = typeof raw.type === "string" ? raw.type : "text";
  const parsedSourceKind = toMdrFieldSourceKind(raw.sourceKind);
  const normalizedSourceKind: MdrFieldSourceKind = isExternalMdrFieldType(normalizedType)
    ? parsedSourceKind === "manual"
      ? "crm_field"
      : parsedSourceKind
    : "manual";
  const parsedSourceConfig = normalizeMdrFieldSourceConfig(raw.sourceConfig);

  return {
    id:
      typeof raw.id === "string" && raw.id.trim().length > 0
        ? raw.id
        : `f_${Date.now().toString(36)}_${index + 1}`,
    key:
      typeof raw.key === "string" && raw.key.trim().length > 0
        ? toMdrFieldKey(raw.key)
        : fallbackKey,
    label,
    type: normalizedType,
    required: Boolean(raw.required),
    sourceKind: normalizedSourceKind,
    sourceConfig: isExternalMdrFieldType(normalizedType)
      ? {
          crmTenantId:
            parsedSourceConfig.crmTenantId && parsedSourceConfig.crmTenantId.trim().length > 0
              ? parsedSourceConfig.crmTenantId
              : defaultTenantId,
          crmAppSlug: parsedSourceConfig.crmAppSlug,
          crmDataSourceId: parsedSourceConfig.crmDataSourceId,
          crmFieldSlug: parsedSourceConfig.crmFieldSlug,
          crmFieldLabel: parsedSourceConfig.crmFieldLabel,
          integrationKey: parsedSourceConfig.integrationKey,
          integrationEndpointId: parsedSourceConfig.integrationEndpointId,
          integrationPath: parsedSourceConfig.integrationPath
        }
      : {
          manualDefaultValue: parsedSourceConfig.manualDefaultValue,
          staticOptions: parsedSourceConfig.staticOptions
        }
  };
}

function normalizeMdrStoredFormRecord(value: unknown): MdrStoredFormRecord | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const raw = value as Record<string, unknown>;
  const id = typeof raw.id === "string" ? raw.id : "";
  const name = typeof raw.name === "string" ? raw.name : "";
  const slug = typeof raw.slug === "string" ? raw.slug : "";
  if (id.trim().length === 0 || name.trim().length === 0) {
    return null;
  }

  const fieldsRaw = Array.isArray(raw.fields) ? raw.fields : [];
  const usedKeys = new Set<string>();
  const fields = fieldsRaw.map((field, index) => {
    const normalized = normalizeMdrStoredFormField(field, index);
    let nextKey = normalized.key;
    let suffix = 2;
    while (usedKeys.has(nextKey)) {
      nextKey = `${normalized.key}_${suffix}`;
      suffix += 1;
    }
    usedKeys.add(nextKey);
    return {
      ...normalized,
      key: nextKey
    };
  });

  return {
    id,
    name,
    slug,
    fields
  };
}

function loadMdrFormRecordsFromStorage(): MdrStoredFormRecord[] {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return [];
  }

  try {
    const rawValue = window.localStorage.getItem(MDR_FORMS_STORAGE_KEY);
    if (!rawValue) {
      return [];
    }
    const parsed = JSON.parse(rawValue) as Array<unknown>;
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((item) => normalizeMdrStoredFormRecord(item))
      .filter((item): item is MdrStoredFormRecord => Boolean(item));
  } catch {
    return [];
  }
}

function inferValueByFieldType(fieldType: string): unknown {
  const normalized = fieldType.toLowerCase();
  if (normalized.includes("number") || normalized.includes("money")) {
    return 0;
  }
  if (normalized.includes("boolean") || normalized.includes("switch")) {
    return false;
  }
  if (normalized.includes("date")) {
    return new Date().toISOString().slice(0, 10);
  }
  return "";
}

function coerceManualValueByFieldType(fieldType: string, value: string): unknown {
  const normalized = fieldType.toLowerCase();
  if (normalized.includes("number") || normalized.includes("money")) {
    const numericValue = Number(value);
    return Number.isNaN(numericValue) ? 0 : numericValue;
  }
  if (normalized.includes("boolean") || normalized.includes("switch")) {
    const lowered = value.trim().toLowerCase();
    return lowered === "true" || lowered === "1" || lowered === "yes";
  }
  return value;
}

function isExternalMdrFieldType(fieldType: string): boolean {
  return fieldType === "dropdown" || fieldType === "mini_table";
}

function createMdrPreviewValueByType(
  fieldType: string,
  rowIndex: number,
  fieldSlug: string
): unknown {
  const normalized = fieldType.toLowerCase();
  if (normalized.includes("number") || normalized.includes("money")) {
    return (rowIndex + 1) * 10;
  }
  if (normalized.includes("boolean") || normalized.includes("switch") || normalized.includes("checkbox")) {
    return rowIndex % 2 === 0;
  }
  if (normalized.includes("date")) {
    return `2026-02-${String(rowIndex + 10).padStart(2, "0")}`;
  }
  if (normalized.includes("email")) {
    return `demo${rowIndex + 1}@example.com`;
  }
  if (normalized.includes("phone")) {
    return `+90 555 000 ${String((rowIndex + 1) * 11).padStart(2, "0")}`;
  }
  if (fieldSlug === "id" || fieldSlug === "autonumber_id") {
    return `${rowIndex + 1}`;
  }
  return `${fieldSlug}_${rowIndex + 1}`;
}

function createCrmPreviewRowsFromFieldOptions(
  fieldOptions: TenantDataSourceFieldOption[],
  rowCount = 4
) {
  if (fieldOptions.length === 0) {
    return [];
  }

  return Array.from({ length: rowCount }).map((_, rowIndex) => {
    const row: Record<string, unknown> = {};
    fieldOptions.slice(0, 8).forEach((fieldOption) => {
      row[fieldOption.slug] = createMdrPreviewValueByType(
        fieldOption.type,
        rowIndex,
        fieldOption.slug
      );
    });
    return row;
  });
}

interface NodeContextMenuState {
  nodeId: string;
  x: number;
  y: number;
}

interface NodeOptionsPopoverPosition {
  x: number;
  y: number;
}

interface NodeOutputPopoverState {
  nodeId: string;
  x: number;
  y: number;
}

interface EdgeFilterPopoverState {
  edgeId: string;
  x: number;
  y: number;
}

interface IntegrationRuntimeState {
  isLoggedIn: boolean;
  isLoginPending: boolean;
  endpointId?: string;
  isEndpointRunning: boolean;
  preview: IntegrationEndpointPreview | null;
  boundExternalDatasourceId?: string;
}

interface ExternalDatasourceMapping {
  sourceField: string;
  sourceType: string;
  targetColumn: string;
}

interface ExternalDatasourceBinding {
  id: string;
  nodeId: string;
  name: string;
  tenantId: string;
  appId: string;
  appSlug: string;
  dataSourceSlug: string;
  integrationKey: string;
  integrationLabel: string;
  endpointId: string;
  endpointLabel: string;
  mappings: ExternalDatasourceMapping[];
  rows: Record<string, unknown>[];
  lastSyncedAt: string;
}

interface MappingModalState {
  nodeId: string;
  tenantId: string;
  integrationKey: string;
  integrationLabel: string;
  endpointId: string;
  endpointLabel: string;
  rows: Record<string, unknown>[];
  mappings: ExternalDatasourceMapping[];
  datasourceName: string;
}

interface CrmExternalLiveState {
  dataSourceId: string | null;
  isLoading: boolean;
  rows: Record<string, unknown>[];
}

interface AutoConnectPreviewState {
  source: string;
  target: string;
}

interface CodeExecutionContext {
  nodeId: string;
  nodeTitle: string;
  now: string;
  upstreamNodeIds: string[];
  upstream: Record<string, Record<string, unknown>>;
}

interface NodeRunOutcome {
  output: Record<string, unknown>;
  hasError: boolean;
  shouldStop: boolean;
  errorMessage?: string;
}

type AutomationTriggerType = "manual" | "scheduled" | "data_arrival" | "webhook";
type AutomationScheduleFrequency = "daily" | "weekdays" | "hourly";

function sleep(milliseconds: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });
}

function crmOperationLabel(operation: CrmNodeOperation): string {
  return operation === "write" ? "Write" : "Read";
}

function crmResourceTypeLabel(resourceType: CrmNodeResourceType): string {
  return resourceType === "template" ? "Template" : "Datasource";
}

function triggerTypeLabel(triggerType: AutomationTriggerType): string {
  switch (triggerType) {
    case "scheduled":
      return "Scheduled";
    case "data_arrival":
      return "Data Arrival";
    case "webhook":
      return "Webhook";
    default:
      return "Manual";
  }
}

function toWaitNodeMode(value: unknown): WaitNodeMode {
  if (value === "condition" || value === "event") {
    return value;
  }

  return "duration";
}

function toWaitDurationUnit(value: unknown): WaitDurationUnit {
  if (value === "seconds" || value === "minutes" || value === "hours") {
    return value;
  }

  return "days";
}

function toWaitConditionOperator(value: unknown): WaitConditionOperator {
  if (
    value === "not_equals" ||
    value === "contains" ||
    value === "exists" ||
    value === "gt" ||
    value === "lt"
  ) {
    return value;
  }

  return "equals";
}

function toMdrApprovalMode(value: unknown): MdrApprovalMode {
  if (value === "parallel") {
    return "parallel";
  }

  return "sequential";
}

function toMdrApprovalAssigneeMode(value: unknown): MdrApprovalAssigneeMode {
  if (value === "user" || value === "mixed") {
    return value;
  }

  return "role";
}

function toMdrApprovalTimeoutAction(value: unknown): MdrApprovalTimeoutAction {
  if (value === "escalate" || value === "auto_reject") {
    return value;
  }

  return "continue_with_warning";
}

function sanitizeMdrApprovalMinApprovals(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 1;
  }

  return Math.max(1, Math.min(20, Math.round(value)));
}

function sanitizeMdrApprovalSlaMinutes(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 60;
  }

  return Math.max(1, Math.min(10080, Math.round(value)));
}

function sanitizeMdrApprovalRoles(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value.filter(
        (item): item is string => typeof item === "string" && item.trim().length > 0
      )
    )
  );
}

function sanitizeMdrApprovalUsers(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value.filter(
        (item): item is string => typeof item === "string" && item.trim().length > 0
      )
    )
  );
}

type MdrApprovalDecision = "approved" | "rejected" | "revised" | "timeout";

function toMdrApprovalDecision(value: unknown): MdrApprovalDecision | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized === "approved" || normalized === "approve") {
    return "approved";
  }
  if (normalized === "rejected" || normalized === "reject") {
    return "rejected";
  }
  if (normalized === "revised" || normalized === "revision" || normalized === "needs_revision") {
    return "revised";
  }
  if (normalized === "timeout" || normalized === "timed_out") {
    return "timeout";
  }

  return null;
}

function sanitizeMdrNotificationChannels(value: unknown): MdrNotificationChannel[] {
  if (!Array.isArray(value)) {
    return ["push"];
  }

  const normalized = value.filter(
    (item): item is MdrNotificationChannel =>
      item === "push" || item === "email" || item === "integration"
  );
  return normalized.length > 0 ? normalized : ["push"];
}

function sanitizeWaitDurationValue(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 1;
  }

  return Math.max(1, Math.min(365, Math.round(value)));
}

function sanitizeWaitEventTimeoutSeconds(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 3600;
  }

  return Math.max(10, Math.min(86400, Math.round(value)));
}

function parseLiteralExpectedValue(rawValue: string): unknown {
  const trimmed = rawValue.trim();
  if (trimmed === "true") {
    return true;
  }
  if (trimmed === "false") {
    return false;
  }
  if (trimmed === "null") {
    return null;
  }
  if (trimmed === "undefined") {
    return undefined;
  }
  const numericValue = Number(trimmed);
  if (!Number.isNaN(numericValue) && trimmed !== "") {
    return numericValue;
  }

  return rawValue;
}

function sanitizeEdgeFilterPriority(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 1;
  }

  return Math.max(1, Math.min(99, Math.round(value)));
}

function isTruthySignal(value: unknown): boolean {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return value !== 0;
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "ok";
  }

  return Boolean(value);
}

function evaluateWaitCondition(
  operator: WaitConditionOperator,
  actualValue: unknown,
  expectedValueRaw: string
): boolean {
  if (operator === "exists") {
    if (actualValue === null || actualValue === undefined) {
      return false;
    }
    if (typeof actualValue === "string") {
      return actualValue.trim().length > 0;
    }

    return true;
  }

  const expectedValue = parseLiteralExpectedValue(expectedValueRaw);
  if (operator === "equals") {
    return actualValue === expectedValue;
  }
  if (operator === "not_equals") {
    return actualValue !== expectedValue;
  }
  if (operator === "contains") {
    return String(actualValue ?? "")
      .toLowerCase()
      .includes(String(expectedValue ?? "").toLowerCase());
  }

  const actualNumber = Number(actualValue);
  const expectedNumber = Number(expectedValue);
  if (!Number.isFinite(actualNumber) || !Number.isFinite(expectedNumber)) {
    return false;
  }

  if (operator === "gt") {
    return actualNumber > expectedNumber;
  }

  if (operator === "lt") {
    return actualNumber < expectedNumber;
  }

  return false;
}

function evaluateEdgeFilterCondition(
  operator: EdgeFilterOperator,
  actualValue: unknown,
  expectedValueRaw: string
): boolean {
  if (operator === "exists") {
    if (actualValue === null || actualValue === undefined) {
      return false;
    }
    if (typeof actualValue === "string") {
      return actualValue.trim().length > 0;
    }
    if (Array.isArray(actualValue)) {
      return actualValue.length > 0;
    }
    if (typeof actualValue === "object") {
      return Object.keys(actualValue as Record<string, unknown>).length > 0;
    }

    return true;
  }

  const expectedValue = parseLiteralExpectedValue(expectedValueRaw);
  if (operator === "equals") {
    return actualValue === expectedValue;
  }
  if (operator === "not_equals") {
    return actualValue !== expectedValue;
  }
  if (operator === "contains") {
    if (Array.isArray(actualValue)) {
      return actualValue.some((item) =>
        String(item ?? "")
          .toLowerCase()
          .includes(String(expectedValue ?? "").toLowerCase())
      );
    }

    return String(actualValue ?? "")
      .toLowerCase()
      .includes(String(expectedValue ?? "").toLowerCase());
  }
  if (operator === "starts_with") {
    return String(actualValue ?? "")
      .toLowerCase()
      .startsWith(String(expectedValue ?? "").toLowerCase());
  }
  if (operator === "ends_with") {
    return String(actualValue ?? "")
      .toLowerCase()
      .endsWith(String(expectedValue ?? "").toLowerCase());
  }

  const actualNumber = Number(actualValue);
  const expectedNumber = Number(expectedValue);
  if (!Number.isFinite(actualNumber) || !Number.isFinite(expectedNumber)) {
    return false;
  }

  if (operator === "gt") {
    return actualNumber > expectedNumber;
  }

  if (operator === "lt") {
    return actualNumber < expectedNumber;
  }

  return false;
}

function toWaitRequestedMilliseconds(value: number, unit: WaitDurationUnit): number {
  if (unit === "seconds") {
    return value * 1_000;
  }
  if (unit === "minutes") {
    return value * 60_000;
  }
  if (unit === "hours") {
    return value * 3_600_000;
  }

  return value * 86_400_000;
}

function toWaitSimulationMilliseconds(waitMode: WaitNodeMode, requestedMs: number): number {
  if (requestedMs <= 0) {
    return 0;
  }

  const baseline = waitMode === "duration" ? 520 : waitMode === "condition" ? 760 : 980;
  const logarithmicBoost = Math.log10(requestedMs + 1) * 260;
  return Math.max(450, Math.min(4200, Math.round(baseline + logarithmicBoost)));
}

function makeCodePromptSummary(prompt: string): string {
  const normalized = prompt.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "transform input";
  }

  return normalized.slice(0, 160);
}

function buildAiCodeScript(prompt: string): string {
  const normalizedPrompt = prompt.toLowerCase();
  const promptSummary = makeCodePromptSummary(prompt);
  const safePromptSummary = JSON.stringify(promptSummary);

  if (
    normalizedPrompt.includes("upper") ||
    normalizedPrompt.includes("uppercase") ||
    normalizedPrompt.includes("buyuk")
  ) {
    return [
      "// AI generated: uppercase string fields",
      "const source = input?.input ?? input ?? {};",
      "const result = Object.fromEntries(",
      "  Object.entries(source).map(([key, value]) => [",
      "    key,",
      "    typeof value === \"string\" ? value.toUpperCase() : value",
      "  ])",
      ");",
      "return result;"
    ].join("\n");
  }

  if (
    normalizedPrompt.includes("lower") ||
    normalizedPrompt.includes("lowercase") ||
    normalizedPrompt.includes("kucuk")
  ) {
    return [
      "// AI generated: lowercase string fields",
      "const source = input?.input ?? input ?? {};",
      "const result = Object.fromEntries(",
      "  Object.entries(source).map(([key, value]) => [",
      "    key,",
      "    typeof value === \"string\" ? value.toLowerCase() : value",
      "  ])",
      ");",
      "return result;"
    ].join("\n");
  }

  if (
    normalizedPrompt.includes("sum") ||
    normalizedPrompt.includes("total") ||
    normalizedPrompt.includes("topla")
  ) {
    return [
      "// AI generated: sum numeric fields",
      "const source = input?.input ?? input ?? {};",
      "const total = Object.values(source).reduce((acc, value) => {",
      "  return typeof value === \"number\" ? acc + value : acc;",
      "}, 0);",
      "return {",
      "  ...source,",
      "  total",
      "};"
    ].join("\n");
  }

  if (
    normalizedPrompt.includes("full name") ||
    normalizedPrompt.includes("fullname") ||
    normalizedPrompt.includes("ad soyad")
  ) {
    return [
      "// AI generated: create fullName field",
      "const source = input?.input ?? input ?? {};",
      "const firstName = String(source.firstName ?? source.ad ?? \"\").trim();",
      "const lastName = String(source.lastName ?? source.soyad ?? \"\").trim();",
      "const fullName = `${firstName} ${lastName}`.trim();",
      "return {",
      "  ...source,",
      "  fullName",
      "};"
    ].join("\n");
  }

  return [
    "// AI generated: generic transformer",
    `const prompt = ${safePromptSummary};`,
    "const source = input?.input ?? input ?? {};",
    "return {",
    "  ...source,",
    "  _aiPrompt: prompt,",
    "  _handledBy: \"code_execution\",",
    "  _generatedAt: context.now",
    "};"
  ].join("\n");
}

function sanitizeAiTemperature(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0.2;
  }

  return Math.max(0, Math.min(1, value));
}

function safeParseJsonObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function buildAiSchemaValue(
  propertyKey: string,
  schemaProperty: Record<string, unknown>,
  seedPayload: Record<string, unknown>
): unknown {
  if (Array.isArray(schemaProperty.enum) && schemaProperty.enum.length > 0) {
    return schemaProperty.enum[0];
  }

  const type = typeof schemaProperty.type === "string" ? schemaProperty.type : "string";
  const seedValue = seedPayload[propertyKey];
  if (seedValue !== undefined && seedValue !== null) {
    return seedValue;
  }

  switch (type) {
    case "number":
    case "integer":
      return 1;
    case "boolean":
      return true;
    case "array":
      return [];
    case "object":
      return {};
    default:
      return `${propertyKey}_value`;
  }
}

function buildAiOutputFromSchema(
  outputSchemaRaw: string,
  seedPayload: Record<string, unknown>,
  fallbackText: string
): Record<string, unknown> {
  const parsedSchema = safeParseJsonObject(outputSchemaRaw);
  if (!parsedSchema) {
    return {
      text: fallbackText
    };
  }

  const schemaPropertiesRaw = parsedSchema.properties;
  if (!schemaPropertiesRaw || typeof schemaPropertiesRaw !== "object" || Array.isArray(schemaPropertiesRaw)) {
    return {
      text: fallbackText
    };
  }

  const schemaProperties = schemaPropertiesRaw as Record<string, unknown>;
  const shapedResult: Record<string, unknown> = {};
  Object.entries(schemaProperties).forEach(([propertyKey, propertySchema]) => {
    if (!propertySchema || typeof propertySchema !== "object" || Array.isArray(propertySchema)) {
      shapedResult[propertyKey] = null;
      return;
    }

    shapedResult[propertyKey] = buildAiSchemaValue(
      propertyKey,
      propertySchema as Record<string, unknown>,
      seedPayload
    );
  });

  if (Object.keys(shapedResult).length === 0) {
    return {
      text: fallbackText
    };
  }

  return shapedResult;
}

function getNodeCenter(node: WorkflowNode): { x: number; y: number } {
  const estimatedWidth = node.width ?? 240;
  const estimatedHeight = node.height ?? 92;

  return {
    x: node.position.x + estimatedWidth / 2,
    y: node.position.y + estimatedHeight / 2
  };
}

function getNodeRectById(nodeId: string): DOMRect | null {
  const nodeElement = document.querySelector(`.react-flow__node[data-id="${nodeId}"]`) as HTMLElement | null;
  if (!nodeElement) {
    return null;
  }

  return nodeElement.getBoundingClientRect();
}

function getRectEdgeDistance(leftRect: DOMRect, rightRect: DOMRect): number {
  const horizontalGap = Math.max(leftRect.left - rightRect.right, rightRect.left - leftRect.right, 0);
  const verticalGap = Math.max(leftRect.top - rightRect.bottom, rightRect.top - leftRect.bottom, 0);
  return Math.hypot(horizontalGap, verticalGap);
}

function hasAnyEdge(nodeId: string, edgeList: WorkflowEdge[]): boolean {
  return edgeList.some((edge) => edge.source === nodeId || edge.target === nodeId);
}

function hasDirectEdgeBetween(
  edgeList: WorkflowEdge[],
  leftNodeId: string,
  rightNodeId: string
): boolean {
  return edgeList.some(
    (edge) =>
      (edge.source === leftNodeId && edge.target === rightNodeId) ||
      (edge.source === rightNodeId && edge.target === leftNodeId)
  );
}

function useIsDesktop(minWidth = 1024) {
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= minWidth);

  useEffect(() => {
    const onResize = () => {
      setIsDesktop(window.innerWidth >= minWidth);
    };

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [minWidth]);

  return isDesktop;
}

function defaultIntegrationRuntime(): IntegrationRuntimeState {
  return {
    isLoggedIn: false,
    isLoginPending: false,
    isEndpointRunning: false,
    preview: null
  };
}

function normalizeMappings(mappings: ExternalDatasourceMapping[]): ExternalDatasourceMapping[] {
  const slugCount = new Map<string, number>();

  return mappings.map((mapping) => {
    const baseSlug = toColumnSlug(mapping.targetColumn || mapping.sourceField || "column");
    const usedCount = slugCount.get(baseSlug) ?? 0;
    slugCount.set(baseSlug, usedCount + 1);

    return {
      ...mapping,
      targetColumn: usedCount === 0 ? baseSlug : `${baseSlug}_${usedCount + 1}`
    };
  });
}

function applyMappingsToRows(
  rows: Record<string, unknown>[],
  mappings: ExternalDatasourceMapping[]
): Record<string, unknown>[] {
  return rows.map((row) => {
    const mappedRow: Record<string, unknown> = {};

    mappings.forEach((mapping) => {
      mappedRow[mapping.targetColumn] = row[mapping.sourceField];
    });

    return mappedRow;
  });
}

function readPathValue(record: Record<string, unknown>, path: string): unknown {
  if (!path) {
    return undefined;
  }

  return path.split(".").reduce<unknown>((currentValue, segment) => {
    if (!currentValue || typeof currentValue !== "object") {
      return undefined;
    }

    return (currentValue as Record<string, unknown>)[segment];
  }, record);
}

function toOutputRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return {
    value
  };
}

function toNodeErrorPolicy(value: unknown): NodeErrorPolicy {
  if (value === "continue" || value === "fallback") {
    return value;
  }

  return "stop";
}

function toNodeRetryCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(5, Math.round(value)));
}

function toNodeRetryDelay(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 450;
  }

  return Math.max(100, Math.min(10000, Math.round(value)));
}

function buildNodeErrorPayload(node: WorkflowNode, message: string, attempts: number): Record<string, unknown> {
  return {
    _kind: node.data.kind,
    _error: true,
    _error_message: message,
    _node_id: node.id,
    _node_title: node.data.title,
    _attempts: attempts
  };
}

function parseFallbackOutput(fallbackJson: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(fallbackJson);
    return toOutputRecord(parsed);
  } catch {
    return null;
  }
}

function normalizeEdgeFilterConfig(value: unknown): EdgeFilterConfig {
  const defaults = createDefaultEdgeFilterConfig();
  if (!value || typeof value !== "object") {
    return defaults;
  }

  const raw = value as Partial<EdgeFilterConfig>;
  const operator: EdgeFilterOperator =
    raw.operator === "not_equals" ||
    raw.operator === "contains" ||
    raw.operator === "starts_with" ||
    raw.operator === "ends_with" ||
    raw.operator === "gt" ||
    raw.operator === "lt" ||
    raw.operator === "exists"
      ? raw.operator
      : "equals";

  return {
    isEnabled: raw.isEnabled === true,
    sourcePath: typeof raw.sourcePath === "string" ? raw.sourcePath : defaults.sourcePath,
    operator,
    value: typeof raw.value === "string" ? raw.value : defaults.value,
    priority: sanitizeEdgeFilterPriority(
      typeof raw.priority === "number"
        ? raw.priority
        : typeof raw.priority === "string"
          ? Number(raw.priority)
          : defaults.priority
    )
  };
}

function edgePassesFilter(
  edge: WorkflowEdge,
  outputMap: Record<string, Record<string, unknown>>
): boolean {
  const filterConfig = normalizeEdgeFilterConfig(edge.data?.filter);
  if (!filterConfig.isEnabled) {
    return true;
  }

  const sourceOutput = outputMap[edge.source];
  if (!sourceOutput) {
    return false;
  }

  const sourcePath = filterConfig.sourcePath.trim();
  const actualValue = sourcePath.length > 0 ? readPathValue(sourceOutput, sourcePath) : sourceOutput;
  return evaluateEdgeFilterCondition(filterConfig.operator, actualValue, filterConfig.value);
}

function sortEdgesByPriority(
  edges: WorkflowEdge[],
  executionIndexByNodeId: Map<string, number>
): WorkflowEdge[] {
  return [...edges].sort((left, right) => {
    const leftFilter = normalizeEdgeFilterConfig(left.data?.filter);
    const rightFilter = normalizeEdgeFilterConfig(right.data?.filter);
    if (leftFilter.priority !== rightFilter.priority) {
      return leftFilter.priority - rightFilter.priority;
    }

    const leftTargetIndex = executionIndexByNodeId.get(left.target) ?? Number.MAX_SAFE_INTEGER;
    const rightTargetIndex = executionIndexByNodeId.get(right.target) ?? Number.MAX_SAFE_INTEGER;
    if (leftTargetIndex !== rightTargetIndex) {
      return leftTargetIndex - rightTargetIndex;
    }

    return left.id.localeCompare(right.id);
  });
}

function runCodeNodeScript(
  script: string,
  inputValue: Record<string, unknown>,
  context: CodeExecutionContext
): Record<string, unknown> {
  const trimmedScript = script.trim();
  if (!trimmedScript) {
    return {
      ...inputValue,
      _kind: "code",
      _warning: "No script provided"
    };
  }

  try {
    const runner = new Function(
      "input",
      "context",
      `"use strict";\n${trimmedScript}`
    ) as (input: Record<string, unknown>, context: CodeExecutionContext) => unknown;
    const result = runner(inputValue, context);
    const normalizedResult = toOutputRecord(result);

    return {
      ...normalizedResult,
      _kind: "code"
    };
  } catch (error) {
    return {
      _kind: "code",
      _error: error instanceof Error ? error.message : "Code execution failed"
    };
  }
}

function resolveTokenOrLiteral(
  value: string,
  outputMap: Record<string, Record<string, unknown>>
): unknown {
  const trimmedValue = value.trim();
  const tokenMatch = trimmedValue.match(/^{{\s*([^{}]+?)\s*}}$/);

  if (!tokenMatch) {
    if (trimmedValue === "true") {
      return true;
    }
    if (trimmedValue === "false") {
      return false;
    }
    if (trimmedValue === "null") {
      return null;
    }
    if (trimmedValue === "undefined") {
      return undefined;
    }

    const numericValue = Number(trimmedValue);
    if (!Number.isNaN(numericValue) && trimmedValue !== "") {
      return numericValue;
    }

    return value;
  }

  const sourcePath = tokenMatch[1];
  const [sourceNodeId, ...fieldPathParts] = sourcePath.split(".");
  if (!sourceNodeId || fieldPathParts.length === 0) {
    return null;
  }

  const sourceOutput = outputMap[sourceNodeId];
  if (!sourceOutput) {
    return null;
  }

  return readPathValue(sourceOutput, fieldPathParts.join("."));
}

function getValueType(value: unknown): string {
  if (value === null) {
    return "null";
  }

  if (Array.isArray(value)) {
    return "array";
  }

  return typeof value;
}

function toSampleString(value: unknown): string {
  if (value === null) {
    return "null";
  }
  if (value === undefined) {
    return "undefined";
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return `[${value.length} item]`;
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function toTextInputValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function resolveTokenReferencesInText(
  text: string,
  outputMap: Record<string, Record<string, unknown>>
): string {
  if (!text.includes("{{")) {
    return text;
  }

  return text.replace(/{{\s*([^{}]+?)\s*}}/g, (_match, sourcePath: string) => {
    const [sourceNodeId, ...fieldPathParts] = sourcePath.split(".");
    if (!sourceNodeId || fieldPathParts.length === 0) {
      return "";
    }

    const sourceOutput = outputMap[sourceNodeId];
    if (!sourceOutput) {
      return "";
    }

    const resolvedValue = readPathValue(sourceOutput, fieldPathParts.join("."));
    return toTextInputValue(resolvedValue);
  });
}

interface FlattenedOutputField {
  path: string;
  value: unknown;
}

function flattenOutputFields(
  value: unknown,
  prefix = "",
  depth = 0,
  maxDepth = 4
): FlattenedOutputField[] {
  if (depth > maxDepth) {
    return prefix ? [{ path: prefix, value }] : [];
  }

  if (value === null || value === undefined) {
    return prefix ? [{ path: prefix, value }] : [];
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return prefix ? [{ path: prefix, value }] : [];
    }

    const firstItem = value[0];
    const nextPath = prefix ? `${prefix}.0` : "0";
    if (typeof firstItem === "object" && firstItem !== null) {
      return flattenOutputFields(firstItem, nextPath, depth + 1, maxDepth);
    }

    return [{ path: nextPath, value: firstItem }];
  }

  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) {
      return prefix ? [{ path: prefix, value }] : [];
    }

    return entries.flatMap(([fieldKey, fieldValue]) => {
      const nextPath = prefix ? `${prefix}.${fieldKey}` : fieldKey;
      if (typeof fieldValue === "object" && fieldValue !== null) {
        return flattenOutputFields(fieldValue, nextPath, depth + 1, maxDepth);
      }

      return [{ path: nextPath, value: fieldValue }];
    });
  }

  return prefix ? [{ path: prefix, value }] : [];
}

function getNodeInputFields(
  node: WorkflowNode,
  crmFields: TenantDataSourceFieldOption[],
  crmTemplateVariables: TenantTemplateVariableOption[]
): MappingInputFieldOption[] {
  switch (node.data.kind) {
    case "trigger":
      return [
        { key: "payload", label: "Payload", hint: "Trigger output payload" },
        { key: "timestamp", label: "Timestamp", hint: "Event time field" }
      ];
    case "router":
      return [
        { key: "route_key", label: "Route Key", hint: "Routing key value" },
        { key: "route_group", label: "Route Group", hint: "Branch grouping value" }
      ];
    case "filter":
      return [
        { key: "left_value", label: "Left Value", hint: "Value to evaluate" },
        { key: "right_value", label: "Right Value", hint: "Comparison value" },
        { key: "fallback", label: "Fallback", hint: "Default value" }
      ];
    case "http":
      return [
        { key: "url", label: "URL", hint: "Request URL" },
        { key: "method", label: "Method", hint: "HTTP method" },
        { key: "headers", label: "Headers", hint: "Header payload" },
        { key: "body", label: "Body", hint: "Request body" }
      ];
    case "integration":
      return [
        { key: "endpoint", label: "Endpoint Param", hint: "Endpoint selector/input" },
        { key: "payload", label: "Payload", hint: "Integration request payload" }
      ];
    case "code":
      return [
        { key: "input", label: "Input", hint: "Main object/value to transform" },
        { key: "options", label: "Options", hint: "Optional flags/config values" }
      ];
    case "ai":
      return [
        { key: "prompt", label: "Prompt", hint: "User prompt content" },
        { key: "context", label: "Context", hint: "Supporting context payload" }
      ];
    case "wait": {
      const waitMode = toWaitNodeMode(node.data.waitMode);
      if (waitMode === "duration") {
        return [
          {
            key: "wait_duration",
            label: "Duration Override",
            hint: "Optional number from upstream to override duration value"
          }
        ];
      }

      if (waitMode === "condition") {
        return [
          {
            key: "wait_value",
            label: "Condition Value",
            hint: "Upstream value checked against wait condition"
          }
        ];
      }

      return [
        {
          key: "wait_event_signal",
          label: "Event Signal",
          hint: "Truthy value resumes instantly"
        },
        {
          key: "wait_event_payload",
          label: "Event Payload",
          hint: "Optional payload arriving with the event"
        }
      ];
    }
    case "mdr_form":
      return [
        {
          key: "request_payload",
          label: "Request Payload",
          hint: "Input payload shown in selected MDR form"
        },
        {
          key: "requester_id",
          label: "Requester Id",
          hint: "Requester user id for assignment rules"
        }
      ];
    case "mdr_form_step":
      return [
        { key: "requester", label: "Requester", hint: "Request initiator user/role" },
        { key: "form_payload", label: "Form Payload", hint: "Mapped form input object" }
      ];
    case "mdr_approval":
      return [
        { key: "approval_subject", label: "Subject", hint: "Approval request title/subject" },
        {
          key: "approval_payload",
          label: "Payload",
          hint: "Approval context payload"
        },
        {
          key: "approval_decision",
          label: "Decision Override",
          hint: "approved | rejected | revised | timeout"
        },
        {
          key: "approval_form_override",
          label: "Form Override",
          hint: "Optional form id override from upstream"
        }
      ];
    case "mdr_notification":
      return [
        { key: "notification_title", label: "Title", hint: "Notification title" },
        { key: "notification_body", label: "Body", hint: "Notification body/message" },
        { key: "notification_context", label: "Context", hint: "Optional metadata payload" }
      ];
    case "crm": {
      const resourceType: CrmNodeResourceType =
        node.data.crmResourceType === "template" ? "template" : "datasource";
      if (resourceType === "template") {
        if (crmTemplateVariables.length > 0) {
          return crmTemplateVariables.map((variableOption) => ({
            key: `crm_tpl_${variableOption.key}`,
            label: variableOption.label,
            hint: `${variableOption.key} (${variableOption.type})${variableOption.required ? " *" : ""}`
          }));
        }

        return [
          { key: "crm_tpl_payload", label: "Template Data", hint: "Template variable payload" }
        ];
      }

      const operation = node.data.crmOperation ?? "read";
      if (operation === "write") {
        if (crmFields.length > 0) {
          return crmFields.slice(0, 24).map((fieldOption) => ({
            key: `crm_${fieldOption.slug}`,
            label: fieldOption.label,
            hint: `target: ${fieldOption.slug} (${fieldOption.type})`
          }));
        }

        return [
          { key: "crm_name", label: "Name", hint: "Target record name" },
          { key: "crm_payload", label: "Payload", hint: "Mapped record payload" }
        ];
      }

      return [
        { key: "query_filter", label: "Filter", hint: "Optional read filter" },
        { key: "query_limit", label: "Limit", hint: "Max records to fetch" }
      ];
    }
    default:
      return [{ key: "value", label: "Value", hint: "Generic input value" }];
  }
}

function buildExternalDatasourceOption(binding: ExternalDatasourceBinding): TenantDataSourceOption {
  return {
    tenantId: binding.tenantId,
    dataSourceId: binding.id,
    name: binding.name,
    appSlug: binding.appSlug,
    dataSourceSlug: binding.dataSourceSlug
  };
}

function AutomationEditorScreen() {
  const isDesktop = useIsDesktop();
  const initialNodes = useMemo(() => createSeedNodes(), []);
  const initialEdges = useMemo(() => createSeedEdges(), []);
  const [reactFlowInstance, setReactFlowInstance] =
    useState<ReactFlowInstance<WorkflowNode, WorkflowEdge> | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<WorkflowNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WorkflowEdge>(initialEdges);

  const [isRunningAutomation, setIsRunningAutomation] = useState(false);
  const [automationTriggerType, setAutomationTriggerType] =
    useState<AutomationTriggerType>("manual");
  const [automationTriggerEnabled, setAutomationTriggerEnabled] = useState(true);
  const [automationScheduleFrequency, setAutomationScheduleFrequency] =
    useState<AutomationScheduleFrequency>("daily");
  const [automationScheduleTime, setAutomationScheduleTime] = useState("09:00");
  const [automationScheduleTimezone, setAutomationScheduleTimezone] = useState(() => {
    const resolvedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return resolvedTimezone && resolvedTimezone.trim().length > 0 ? resolvedTimezone : "UTC";
  });
  const [automationDataSourceType, setAutomationDataSourceType] =
    useState<"any_upstream" | "integration_endpoint" | "crm_read">("any_upstream");
  const [automationDataDebounceSeconds, setAutomationDataDebounceSeconds] = useState(20);
  const [automationWebhookMethod, setAutomationWebhookMethod] = useState<"POST" | "PUT">("POST");
  const [automationWebhookPath, setAutomationWebhookPath] = useState("/automation/incoming");
  const [isNodeDragActive, setIsNodeDragActive] = useState(false);
  const [nodeContextMenu, setNodeContextMenu] = useState<NodeContextMenuState | null>(null);
  const [nodeOptionsPopoverPosition, setNodeOptionsPopoverPosition] =
    useState<NodeOptionsPopoverPosition | null>(null);
  const [nodeOutputPopover, setNodeOutputPopover] = useState<NodeOutputPopoverState | null>(null);
  const [edgeFilterPopover, setEdgeFilterPopover] = useState<EdgeFilterPopoverState | null>(null);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [autoConnectPreview, setAutoConnectPreview] = useState<AutoConnectPreviewState | null>(null);
  const [mappingExpressionByNodeId, setMappingExpressionByNodeId] = useState<Record<string, string>>({});
  const [mappingAssignmentsByNodeId, setMappingAssignmentsByNodeId] = useState<
    Record<string, Record<string, string>>
  >({});
  const [nodeOutputByNodeId, setNodeOutputByNodeId] = useState<Record<string, Record<string, unknown>>>({});
  const [nodeOutputIndicatorByNodeId, setNodeOutputIndicatorByNodeId] = useState<
    Record<string, boolean>
  >({});
  const [mdrAuditEvents, setMdrAuditEvents] = useState<MdrAuditEvent[]>([]);
  const [mdrRunInstanceById, setMdrRunInstanceById] = useState<Record<string, MdrRunInstanceState>>(
    {}
  );
  const [integrationRuntimeByNodeId, setIntegrationRuntimeByNodeId] = useState<
    Record<string, IntegrationRuntimeState>
  >({});
  const [codeAiGeneratingByNodeId, setCodeAiGeneratingByNodeId] = useState<Record<string, boolean>>({});
  const [mappingModal, setMappingModal] = useState<MappingModalState | null>(null);
  const [isExternalDatasourceModalOpen, setIsExternalDatasourceModalOpen] = useState(false);
  const [selectedExternalDatasourceId, setSelectedExternalDatasourceId] = useState<string | null>(null);
  const [externalDataSources, setExternalDataSources] = useState<ExternalDatasourceBinding[]>([]);
  const [isMdrFormsModalOpen, setIsMdrFormsModalOpen] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [mdrFormOptions, setMdrFormOptions] = useState<MdrFormOption[]>(() =>
    loadMdrFormOptionsFromStorage()
  );
  const [crmExternalLiveState, setCrmExternalLiveState] = useState<CrmExternalLiveState>({
    dataSourceId: null,
    isLoading: false,
    rows: []
  });
  const ignoreNextNodeClickRef = useRef(false);
  const appendMdrAuditEvent = useCallback(
    (eventInput: Omit<MdrAuditEvent, "id" | "at">) => {
      const nextEvent: MdrAuditEvent = {
        ...eventInput,
        id: `audit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        at: new Date().toISOString()
      };
      setMdrAuditEvents((currentEvents) => [nextEvent, ...currentEvents].slice(0, 200));
    },
    []
  );
  const patchMdrRunInstance = useCallback(
    (instanceId: string, patch: Partial<MdrRunInstanceState>) => {
      setMdrRunInstanceById((currentInstances) => {
        const currentInstance = currentInstances[instanceId] ?? {
          id: instanceId,
          status: "running",
          startedAt: new Date().toISOString(),
          lastActivityAt: new Date().toISOString()
        };
        return {
          ...currentInstances,
          [instanceId]: {
            ...currentInstance,
            ...patch,
            id: instanceId,
            lastActivityAt: patch.lastActivityAt ?? new Date().toISOString()
          }
        };
      });
    },
    []
  );
  const refreshMdrFormOptions = useCallback(() => {
    setMdrFormOptions(loadMdrFormOptionsFromStorage());
  }, []);

  const handleOpenEdgeFilterPopover = useCallback((edgeId: string, clientPoint?: ClientPoint) => {
    const popupWidth = 360;
    const popupHeight = 420;
    const sourceX = clientPoint?.x ?? window.innerWidth / 2;
    const sourceY = clientPoint?.y ?? window.innerHeight / 2;
    let nextX = sourceX + 10;
    let nextY = sourceY + 10;

    if (nextX + popupWidth > window.innerWidth - 8) {
      nextX = window.innerWidth - popupWidth - 8;
    }
    if (nextY + popupHeight > window.innerHeight - 8) {
      nextY = window.innerHeight - popupHeight - 8;
    }
    if (nextX < 8) {
      nextX = 8;
    }
    if (nextY < 8) {
      nextY = 8;
    }

    setNodeContextMenu(null);
    setFocusedNodeId(null);
    setNodeOutputPopover(null);
    setEdgeFilterPopover({
      edgeId,
      x: nextX,
      y: nextY
    });
  }, []);

  const selectedNodes = useMemo(() => nodes.filter((node) => node.selected), [nodes]);
  const selectedEdges = useMemo(() => edges.filter((edge) => edge.selected), [edges]);
  const selectedNodeIds = useMemo(
    () => new Set(selectedNodes.map((node) => node.id)),
    [selectedNodes]
  );
  const selectedEdgeIds = useMemo(
    () => new Set(selectedEdges.map((edge) => edge.id)),
    [selectedEdges]
  );
  const mdrRunInstances = useMemo(
    () =>
      Object.values(mdrRunInstanceById).sort(
        (left, right) =>
          new Date(right.lastActivityAt).getTime() - new Date(left.lastActivityAt).getTime()
      ),
    [mdrRunInstanceById]
  );
  const mdrFormStepOptions = useMemo(
    () => mdrFormOptions.map((formOption) => ({ id: formOption.id, name: formOption.name })),
    [mdrFormOptions]
  );
  const mdrRoleOptions = useMemo(
    () => ["Requester", "Team Lead", "Finance", "Procurement", "Admin"],
    []
  );
  const mdrApproverOptions = useMemo(
    () => [...MDR_APPROVER_OPTIONS],
    []
  );
  const isTriggerConfigValid = useMemo(() => {
    if (automationTriggerType === "scheduled") {
      return (
        automationScheduleTime.trim().length > 0 &&
        automationScheduleTimezone.trim().length > 0
      );
    }

    if (automationTriggerType === "data_arrival") {
      return Number.isFinite(automationDataDebounceSeconds) && automationDataDebounceSeconds >= 0;
    }

    if (automationTriggerType === "webhook") {
      return automationWebhookPath.trim().length > 0;
    }

    return true;
  }, [
    automationDataDebounceSeconds,
    automationScheduleTime,
    automationScheduleTimezone,
    automationTriggerType,
    automationWebhookPath
  ]);
  const triggerSummaryText = useMemo(() => {
    if (automationTriggerType === "scheduled") {
      const frequencyLabel =
        automationScheduleFrequency === "hourly"
          ? "hourly"
          : automationScheduleFrequency === "weekdays"
            ? "weekdays"
            : "daily";
      return `${frequencyLabel} @ ${automationScheduleTime} (${automationScheduleTimezone})`;
    }

    if (automationTriggerType === "data_arrival") {
      const sourceLabel =
        automationDataSourceType === "integration_endpoint"
          ? "integration endpoint output"
          : automationDataSourceType === "crm_read"
            ? "Docyrus API read rows"
            : "any upstream data";
      return `${sourceLabel}, debounce ${automationDataDebounceSeconds}s`;
    }

    if (automationTriggerType === "webhook") {
      return `${automationWebhookMethod} ${automationWebhookPath}`;
    }

    return "manual run only";
  }, [
    automationDataDebounceSeconds,
    automationDataSourceType,
    automationScheduleFrequency,
    automationScheduleTime,
    automationScheduleTimezone,
    automationTriggerType,
    automationWebhookMethod,
    automationWebhookPath
  ]);
  const runAutomationButtonLabel = isRunningAutomation
    ? "Running automation..."
    : automationTriggerType === "scheduled"
      ? "Simulate Scheduled Run"
      : automationTriggerType === "data_arrival"
        ? "Simulate Data Trigger"
        : automationTriggerType === "webhook"
          ? "Simulate Webhook Trigger"
          : "Run Automation";
  const renderedEdges = useMemo(() => {
    const edgesWithFilterActions = edges.map((edge) => {
      const edgeFilter = normalizeEdgeFilterConfig(edge.data?.filter);
      const isFilterEnabled = edgeFilter.isEnabled;

      return {
        ...edge,
        type: edge.type ?? "filterEdge",
        style: {
          ...edge.style,
          ...(isFilterEnabled
            ? {
                stroke: "#f59e0b",
                strokeWidth: 1.8
              }
            : {})
        },
        data: {
          ...edge.data,
          filter: edgeFilter,
          onOpenFilterPopover: handleOpenEdgeFilterPopover
        }
      };
    });

    if (!autoConnectPreview) {
      return edgesWithFilterActions;
    }

    const previewEdgeId = `edge_preview_${autoConnectPreview.source}_${autoConnectPreview.target}`;
    const previewEdge: WorkflowEdge = {
      id: previewEdgeId,
      source: autoConnectPreview.source,
      target: autoConnectPreview.target,
      sourceHandle: "out",
      targetHandle: "in",
      type: "smoothstep",
      animated: true,
      selectable: false,
      style: {
        stroke: "#7aa7ff",
        strokeDasharray: "5 4",
        strokeWidth: 1.5
      }
    };

    return [...edgesWithFilterActions, previewEdge];
  }, [autoConnectPreview, edges, handleOpenEdgeFilterPopover]);
  const renderedNodes = useMemo(() => {
    return nodes.map((node) => {
      const autoConnectSignal: WorkflowNode["data"]["autoConnectSignal"] =
        autoConnectPreview?.source === node.id
          ? "source"
          : autoConnectPreview?.target === node.id
            ? "target"
            : undefined;
      const hasPreviewConnection =
        autoConnectPreview?.source === node.id || autoConnectPreview?.target === node.id;
      const hasConnection = hasAnyEdge(node.id, edges) || hasPreviewConnection;
      const connectionWarning = hasConnection
        ? undefined
        : "Bu node bagli degil. Akisa dahil etmek icin bir baglanti kurun.";
      const hasOutputIndicator = Boolean(
        nodeOutputIndicatorByNodeId[node.id] && nodeOutputByNodeId[node.id]
      );

      return {
        ...node,
        data: {
          ...node.data,
          autoConnectSignal,
          connectionWarning,
          hasOutputIndicator
        }
      };
    });
  }, [autoConnectPreview, edges, nodeOutputByNodeId, nodeOutputIndicatorByNodeId, nodes]);

  const contextMenuNode = useMemo(() => {
    if (!nodeContextMenu) {
      return null;
    }

    return nodes.find((node) => node.id === nodeContextMenu.nodeId) ?? null;
  }, [nodeContextMenu, nodes]);
  const selectedConfigNode = useMemo(() => {
    if (!focusedNodeId) {
      return null;
    }

    return nodes.find((node) => node.id === focusedNodeId) ?? null;
  }, [focusedNodeId, nodes]);
  const outputPopoverNode = useMemo(() => {
    if (!nodeOutputPopover) {
      return null;
    }

    return nodes.find((node) => node.id === nodeOutputPopover.nodeId) ?? null;
  }, [nodeOutputPopover, nodes]);
  const outputPopoverJson = useMemo(() => {
    if (!nodeOutputPopover) {
      return "{}";
    }

    const outputRecord = nodeOutputByNodeId[nodeOutputPopover.nodeId];
    if (!outputRecord) {
      return "{}";
    }

    return JSON.stringify(outputRecord, null, 2);
  }, [nodeOutputByNodeId, nodeOutputPopover]);
  const edgeFilterPopoverEdge = useMemo(() => {
    if (!edgeFilterPopover) {
      return null;
    }

    return edges.find((edge) => edge.id === edgeFilterPopover.edgeId) ?? null;
  }, [edgeFilterPopover, edges]);
  const edgeFilterPopoverConfig = useMemo(
    () => normalizeEdgeFilterConfig(edgeFilterPopoverEdge?.data?.filter),
    [edgeFilterPopoverEdge]
  );
  const edgeFilterSourceNode = useMemo(() => {
    if (!edgeFilterPopoverEdge) {
      return null;
    }

    return nodes.find((node) => node.id === edgeFilterPopoverEdge.source) ?? null;
  }, [edgeFilterPopoverEdge, nodes]);
  const edgeFilterTargetNode = useMemo(() => {
    if (!edgeFilterPopoverEdge) {
      return null;
    }

    return nodes.find((node) => node.id === edgeFilterPopoverEdge.target) ?? null;
  }, [edgeFilterPopoverEdge, nodes]);

  const selectedIntegrationNode = useMemo(() => {
    if (!selectedConfigNode) {
      return null;
    }

    return selectedConfigNode.data.kind === "integration" ? selectedConfigNode : null;
  }, [selectedConfigNode]);

  const selectedIntegrationRuntime = useMemo(() => {
    if (!selectedIntegrationNode) {
      return defaultIntegrationRuntime();
    }

    return integrationRuntimeByNodeId[selectedIntegrationNode.id] ?? defaultIntegrationRuntime();
  }, [integrationRuntimeByNodeId, selectedIntegrationNode]);

  const selectedIntegrationKey =
    selectedIntegrationNode && typeof selectedIntegrationNode.data.integrationKey === "string"
      ? selectedIntegrationNode.data.integrationKey
      : undefined;

  const integrationEndpoints = useMemo(() => {
    if (!selectedIntegrationKey) {
      return [];
    }

    return getIntegrationEndpointOptions(selectedIntegrationKey);
  }, [selectedIntegrationKey]);

  const selectedIntegrationConnectedDatasourceName = useMemo(() => {
    if (!selectedIntegrationRuntime.boundExternalDatasourceId) {
      return null;
    }

    return (
      externalDataSources.find(
        (dataSource) => dataSource.id === selectedIntegrationRuntime.boundExternalDatasourceId
      )?.name ?? null
    );
  }, [externalDataSources, selectedIntegrationRuntime.boundExternalDatasourceId]);

  const selectedExternalDatasourcePreview = useMemo(() => {
    if (!selectedExternalDatasourceId) {
      return null;
    }

    return externalDataSources.find((dataSource) => dataSource.id === selectedExternalDatasourceId) ?? null;
  }, [externalDataSources, selectedExternalDatasourceId]);

  const selectedCrmNode = useMemo(() => {
    if (!selectedConfigNode || selectedConfigNode.data.kind !== "crm") {
      return null;
    }

    return selectedConfigNode;
  }, [selectedConfigNode]);
  const selectedCrmResourceType: CrmNodeResourceType =
    selectedCrmNode?.data.crmResourceType === "template" ? "template" : "datasource";
  const selectedCrmOperation: CrmNodeOperation =
    selectedCrmResourceType === "template"
      ? "write"
      : selectedCrmNode?.data.crmOperation === "write"
        ? "write"
        : "read";

  const crmTenantId = selectedCrmNode?.data.crmTenantId;
  const baseCrmAppOptions = useMemo(() => {
    if (!crmTenantId) {
      return [];
    }

    return getAppsByTenantId(crmTenantId);
  }, [crmTenantId]);

  const crmAppOptions = useMemo(() => {
    if (!crmTenantId || selectedCrmResourceType === "template") {
      return [];
    }

    const hasExternalDataSource = externalDataSources.some((dataSource) => dataSource.tenantId === crmTenantId);
    if (!hasExternalDataSource) {
      return baseCrmAppOptions;
    }

    const externalAppOption: TenantAppOption = {
      id: EXTERNAL_APP_ID,
      tenantId: crmTenantId,
      name: "External Datasource",
      slug: EXTERNAL_APP_SLUG,
      type: "inline-app"
    };

    return [...baseCrmAppOptions, externalAppOption];
  }, [baseCrmAppOptions, crmTenantId, externalDataSources, selectedCrmResourceType]);

  const crmTemplateOptions = useMemo<TenantTemplateOption[]>(() => {
    if (!crmTenantId || selectedCrmResourceType !== "template") {
      return [];
    }

    return getTemplatesByTenantId(crmTenantId);
  }, [crmTenantId, selectedCrmResourceType]);

  const selectedCrmTemplateId =
    selectedCrmNode && typeof selectedCrmNode.data.crmTemplateId === "string"
      ? selectedCrmNode.data.crmTemplateId
      : undefined;

  const crmTemplateVariables = useMemo<TenantTemplateVariableOption[]>(() => {
    if (!selectedCrmTemplateId || selectedCrmResourceType !== "template") {
      return [];
    }

    return getTemplateVariablesByTemplateId(selectedCrmTemplateId);
  }, [selectedCrmResourceType, selectedCrmTemplateId]);

  const crmDataSourceOptions = useMemo(() => {
    if (selectedCrmResourceType !== "datasource") {
      return [];
    }

    if (!selectedCrmNode?.data.crmTenantId || !selectedCrmNode.data.crmAppSlug) {
      return [];
    }

    if (selectedCrmNode.data.crmAppSlug === EXTERNAL_APP_SLUG) {
      return externalDataSources
        .filter((dataSource) => dataSource.tenantId === selectedCrmNode.data.crmTenantId)
        .map(buildExternalDatasourceOption)
        .sort((left, right) => left.name.localeCompare(right.name));
    }

    return getDataSourcesByTenantAndApp(
      selectedCrmNode.data.crmTenantId,
      selectedCrmNode.data.crmAppSlug
    );
  }, [externalDataSources, selectedCrmNode, selectedCrmResourceType]);

  const selectedCrmExternalDatasource = useMemo(() => {
    if (selectedCrmResourceType !== "datasource") {
      return null;
    }

    if (!selectedCrmNode?.data.crmDataSourceId || selectedCrmNode.data.crmAppSlug !== EXTERNAL_APP_SLUG) {
      return null;
    }

    return (
      externalDataSources.find((dataSource) => dataSource.id === selectedCrmNode.data.crmDataSourceId) ?? null
    );
  }, [externalDataSources, selectedCrmNode, selectedCrmResourceType]);

  const crmFieldOptions = useMemo<TenantDataSourceFieldOption[]>(() => {
    if (selectedCrmResourceType === "template") {
      return crmTemplateVariables.map((variableOption) => ({
        label: variableOption.label,
        slug: variableOption.key,
        type: variableOption.type
      }));
    }

    if (selectedCrmExternalDatasource) {
      return selectedCrmExternalDatasource.mappings.map((mapping) => ({
        label: mapping.targetColumn,
        slug: mapping.targetColumn,
        type: mapping.sourceType
      }));
    }

    if (!selectedCrmNode?.data.crmDataSourceId) {
      return [];
    }

    return getTenantDataSourceFields(selectedCrmNode.data.crmDataSourceId);
  }, [crmTemplateVariables, selectedCrmExternalDatasource, selectedCrmNode, selectedCrmResourceType]);

  const collectUpstreamNodeIds = useCallback(
    (targetNodeId: string) => {
      const visited = new Set<string>();
      const stack = edges.filter((edge) => edge.target === targetNodeId).map((edge) => edge.source);

      while (stack.length > 0) {
        const nodeId = stack.pop();
        if (!nodeId || visited.has(nodeId)) {
          continue;
        }

        visited.add(nodeId);
        edges.forEach((edge) => {
          if (edge.target === nodeId && !visited.has(edge.source)) {
            stack.push(edge.source);
          }
        });
      }

      return Array.from(visited);
    },
    [edges]
  );

  const resolveNodeMappingExpression = useCallback(
    (nodeId: string, outputMap: Record<string, Record<string, unknown>>) => {
      const mappingExpression = mappingExpressionByNodeId[nodeId]?.trim();
      if (!mappingExpression) {
        return null;
      }

      const replacedExpression = mappingExpression.replace(
        /{{\s*([^{}]+?)\s*}}/g,
        (_match, sourcePath: string) => {
          const [sourceNodeId, ...fieldPathParts] = sourcePath.split(".");
          if (!sourceNodeId || fieldPathParts.length === 0) {
            return "null";
          }

          const sourceOutput = outputMap[sourceNodeId];
          if (!sourceOutput) {
            return "null";
          }

          const resolvedValue = readPathValue(sourceOutput, fieldPathParts.join("."));
          return JSON.stringify(resolvedValue ?? null);
        }
      );

      try {
        return JSON.parse(replacedExpression) as Record<string, unknown>;
      } catch {
        return {
          value: replacedExpression
        };
      }
    },
    [mappingExpressionByNodeId]
  );

  const buildNodeOutput = useCallback(
    (
      nodeId: string,
      outputMap: Record<string, Record<string, unknown>>
    ): Record<string, unknown> => {
      const node = nodes.find((currentNode) => currentNode.id === nodeId);
      if (!node) {
        return {
          nodeId
        };
      }

      if (node.data.kind === "integration") {
        const integrationRuntime = integrationRuntimeByNodeId[nodeId];
        const firstPreviewRow = integrationRuntime?.preview?.rows[0];
        if (firstPreviewRow) {
          const integrationKey =
            typeof node.data.integrationKey === "string" ? node.data.integrationKey : null;
          return {
            ...firstPreviewRow,
            _kind: "integration",
            _endpoint: integrationRuntime.preview?.endpointId ?? null,
            _integration_key: integrationKey
          };
        }
      }

      if (node.data.kind === "crm") {
        const crmResourceType: CrmNodeResourceType =
          node.data.crmResourceType === "template" ? "template" : "datasource";

        if (crmResourceType === "template" && node.data.crmTemplateId) {
          const assignments = mappingAssignmentsByNodeId[nodeId] ?? {};
          const payload = Object.fromEntries(
            Object.entries(assignments)
              .filter(([fieldKey]) => fieldKey.startsWith("crm_tpl_"))
              .map(([fieldKey, fieldValue]) => [
                fieldKey.replace(/^crm_tpl_/, ""),
                resolveTokenOrLiteral(fieldValue, outputMap)
              ])
          );
          const renderedTemplate = renderTenantTemplateById(node.data.crmTemplateId, payload);

          return {
            ...payload,
            _kind: "crm_template",
            _crm_resource: "template",
            _template_id: node.data.crmTemplateId,
            _template_name: node.data.crmTemplateName ?? node.data.crmTemplateId,
            _template_type: node.data.crmTemplateType ?? "generic",
            _render_subject: renderedTemplate?.subject ?? null,
            _render_body: renderedTemplate?.body ?? "",
            _result: "rendered"
          };
        }

        if (crmResourceType === "datasource" && node.data.crmDataSourceId) {
          const crmOperation: CrmNodeOperation = node.data.crmOperation ?? "read";
          if (crmOperation === "read") {
            if (node.data.crmAppSlug === EXTERNAL_APP_SLUG) {
              const externalBinding = externalDataSources.find(
                (dataSource) => dataSource.id === node.data.crmDataSourceId
              );
              const firstExternalRow = externalBinding?.rows[0];
              if (firstExternalRow) {
                return {
                  ...firstExternalRow,
                  _kind: "crm_external",
                  _crm_operation: "read"
                };
              }
            }

            const crmFields = getTenantDataSourceFields(node.data.crmDataSourceId).slice(0, 12);
            if (crmFields.length > 0) {
              return Object.fromEntries(crmFields.map((field) => [field.slug, `${field.type}_value`]));
            }
          }

          if (crmOperation === "write") {
            const assignments = mappingAssignmentsByNodeId[nodeId] ?? {};
            const payload = Object.fromEntries(
              Object.entries(assignments)
                .filter(([fieldKey]) => fieldKey.startsWith("crm_") && !fieldKey.startsWith("crm_tpl_"))
                .map(([fieldKey, fieldValue]) => [
                  fieldKey.replace(/^crm_/, ""),
                  resolveTokenOrLiteral(fieldValue, outputMap)
                ])
            );

            return {
              ...payload,
              _kind: "crm_write",
              _crm_operation: "write",
              _datasource: node.data.crmDataSourceSlug ?? node.data.crmDataSourceId,
              _written_fields: Object.keys(payload).length,
              _result: "success"
            };
          }
        }
      }

      if (node.data.kind === "wait") {
        const waitMode = toWaitNodeMode(node.data.waitMode);
        const waitDurationUnit = toWaitDurationUnit(node.data.waitDurationUnit);
        const waitDurationValue = sanitizeWaitDurationValue(node.data.waitDurationValue);
        const waitConditionOperator = toWaitConditionOperator(node.data.waitConditionOperator);
        const waitExpectedValue =
          typeof node.data.waitExpectedValue === "string" ? node.data.waitExpectedValue : "true";
        const waitEventName =
          typeof node.data.waitEventName === "string" ? node.data.waitEventName.trim() : "";
        const waitEventTimeoutSeconds = sanitizeWaitEventTimeoutSeconds(
          node.data.waitEventTimeoutSeconds
        );

        const mappingAssignments = mappingAssignmentsByNodeId[nodeId] ?? {};
        const resolvedMappingInput = Object.fromEntries(
          Object.entries(mappingAssignments).map(([fieldKey, fieldValue]) => [
            fieldKey,
            resolveTokenOrLiteral(fieldValue, outputMap)
          ])
        );

        if (waitMode === "duration") {
          const overrideValue = resolvedMappingInput.wait_duration;
          const overrideNumeric =
            typeof overrideValue === "number"
              ? overrideValue
              : typeof overrideValue === "string"
                ? Number(overrideValue)
                : NaN;
          const effectiveDurationValue =
            Number.isFinite(overrideNumeric) && overrideNumeric > 0
              ? sanitizeWaitDurationValue(overrideNumeric)
              : waitDurationValue;
          const requestedMs = toWaitRequestedMilliseconds(effectiveDurationValue, waitDurationUnit);
          const simulatedMs = toWaitSimulationMilliseconds(waitMode, requestedMs);

          return {
            _kind: "wait",
            _wait_mode: "duration",
            _wait_requested_value: effectiveDurationValue,
            _wait_requested_unit: waitDurationUnit,
            _wait_requested_ms: requestedMs,
            _wait_simulated_ms: simulatedMs,
            _wait_resumed: true
          };
        }

        if (waitMode === "condition") {
          const actualValue = resolvedMappingInput.wait_value;
          const conditionMetBeforeWait = evaluateWaitCondition(
            waitConditionOperator,
            actualValue,
            waitExpectedValue
          );
          const requestedMs = toWaitRequestedMilliseconds(waitDurationValue, waitDurationUnit);
          const simulatedMs = conditionMetBeforeWait
            ? 0
            : toWaitSimulationMilliseconds(waitMode, requestedMs);

          return {
            _kind: "wait",
            _wait_mode: "condition",
            _wait_condition_operator: waitConditionOperator,
            _wait_expected_value: waitExpectedValue,
            _wait_actual_value: actualValue ?? null,
            _wait_condition_met_before_wait: conditionMetBeforeWait,
            _wait_condition_met_after_wait: true,
            _wait_requested_value: waitDurationValue,
            _wait_requested_unit: waitDurationUnit,
            _wait_requested_ms: requestedMs,
            _wait_simulated_ms: simulatedMs,
            _wait_resumed: true
          };
        }

        const eventSignal = resolvedMappingInput.wait_event_signal;
        const receivedImmediately = isTruthySignal(eventSignal);
        const requestedMs = waitEventTimeoutSeconds * 1_000;
        const simulatedMs = receivedImmediately
          ? 0
          : toWaitSimulationMilliseconds(waitMode, requestedMs);

        return {
          _kind: "wait",
          _wait_mode: "event",
          _wait_event_name: waitEventName || "external_event",
          _wait_event_timeout_seconds: waitEventTimeoutSeconds,
          _wait_event_received_immediately: receivedImmediately,
          _wait_event_received: true,
          _wait_event_payload: resolvedMappingInput.wait_event_payload ?? null,
          _wait_requested_ms: requestedMs,
          _wait_simulated_ms: simulatedMs,
          _wait_resumed: true
        };
      }

      if (node.data.kind === "code") {
        const mappingAssignments = mappingAssignmentsByNodeId[nodeId] ?? {};
        const resolvedMappingInput = Object.fromEntries(
          Object.entries(mappingAssignments).map(([fieldKey, fieldValue]) => [
            fieldKey,
            resolveTokenOrLiteral(fieldValue, outputMap)
          ])
        );
        const upstreamNodeIds = collectUpstreamNodeIds(nodeId);
        const fallbackInput =
          upstreamNodeIds.length > 0 ? outputMap[upstreamNodeIds[0]] ?? {} : {};
        const inputValue =
          Object.keys(resolvedMappingInput).length > 0
            ? resolvedMappingInput
            : fallbackInput;
        const context: CodeExecutionContext = {
          nodeId: node.id,
          nodeTitle: node.data.title,
          now: new Date().toISOString(),
          upstreamNodeIds,
          upstream: outputMap
        };
        const script =
          typeof node.data.codeScript === "string" && node.data.codeScript.trim().length > 0
            ? node.data.codeScript
            : buildAiCodeScript("transform input");

        return runCodeNodeScript(script, inputValue, context);
      }

      if (node.data.kind === "ai") {
        const mappingAssignments = mappingAssignmentsByNodeId[nodeId] ?? {};
        const resolvedMappingInput = Object.fromEntries(
          Object.entries(mappingAssignments).map(([fieldKey, fieldValue]) => [
            fieldKey,
            resolveTokenOrLiteral(fieldValue, outputMap)
          ])
        );
        const mappedPrompt = toTextInputValue(resolvedMappingInput.prompt);
        const promptValue = mappedPrompt.length > 0 ? mappedPrompt : `Generate response for ${node.data.title}`;
        const configuredSystemPrompt =
          typeof node.data.aiSystemPrompt === "string"
            ? resolveTokenReferencesInText(node.data.aiSystemPrompt, outputMap).trim()
            : "";
        const systemPrompt = configuredSystemPrompt;
        const contextValue =
          resolvedMappingInput.context && typeof resolvedMappingInput.context === "object"
            ? (resolvedMappingInput.context as Record<string, unknown>)
            : resolvedMappingInput;
        const model = typeof node.data.aiModel === "string" ? node.data.aiModel : "gpt-4.1-mini";
        const outputSchemaRaw =
          typeof node.data.aiOutputSchema === "string" ? node.data.aiOutputSchema : "";
        const generatedOutput = buildAiOutputFromSchema(
          outputSchemaRaw,
          contextValue,
          `Model ${model} produced response for: ${promptValue}`
        );

        return {
          ...generatedOutput,
          _kind: "ai",
          _model: model,
          _temperature: sanitizeAiTemperature(node.data.aiTemperature),
          _prompt: promptValue,
          _system_prompt: systemPrompt,
          _schema_applied: outputSchemaRaw.trim().length > 0
        };
      }

      if (node.data.kind === "mdr_form_step") {
        const stepName =
          typeof node.data.mdrFormStepName === "string" && node.data.mdrFormStepName.trim().length > 0
            ? node.data.mdrFormStepName
            : "Form Step";
        const stepId =
          typeof node.data.mdrFormStepId === "string" ? node.data.mdrFormStepId : "";
        const mappedInput = resolveNodeMappingExpression(nodeId, outputMap) ?? {};
        return {
          _kind: "mdr_form_step",
          _step_id: stepId,
          _step_name: stepName,
          _submitted: true,
          _payload: mappedInput
        };
      }

      if (node.data.kind === "mdr_form") {
        const formId = typeof node.data.mdrFormId === "string" ? node.data.mdrFormId : "";
        const formName = typeof node.data.mdrFormName === "string" ? node.data.mdrFormName : "";
        const formSlug = typeof node.data.mdrFormSlug === "string" ? node.data.mdrFormSlug : "";
        const mappedInput = resolveNodeMappingExpression(nodeId, outputMap) ?? {};
        const requestPayload =
          mappedInput.request_payload && typeof mappedInput.request_payload === "object"
            ? (mappedInput.request_payload as Record<string, unknown>)
            : mappedInput;
        const requesterId =
          typeof mappedInput.requester_id === "string"
            ? mappedInput.requester_id
            : typeof mappedInput.requesterId === "string"
              ? mappedInput.requesterId
              : null;
        const selectedForm = loadMdrFormRecordsFromStorage().find(
          (formRecord) => formRecord.id === formId
        );
        const resolvedFields = (selectedForm?.fields ?? []).map((field) => {
          const sourceConfig = field.sourceConfig ?? {};
          const payloadValue =
            Object.prototype.hasOwnProperty.call(requestPayload, field.key)
              ? requestPayload[field.key]
              : Object.prototype.hasOwnProperty.call(requestPayload, field.id)
                ? requestPayload[field.id]
                : undefined;
          let value: unknown = payloadValue;
          const isExternalField = isExternalMdrFieldType(field.type);

          const resolveExternalRows = () => {
            if (field.sourceKind === "crm_field") {
              const dataSourceId = sourceConfig.crmDataSourceId;
              if (!dataSourceId) {
                return [];
              }
              const crmFields = getTenantDataSourceFields(dataSourceId);
              return createCrmPreviewRowsFromFieldOptions(crmFields, 4);
            }

            if (field.sourceKind === "integration_field") {
              const integrationKey = sourceConfig.integrationKey;
              const integrationEndpointId = sourceConfig.integrationEndpointId;
              if (integrationKey && integrationEndpointId) {
                const integrationPreview = runIntegrationEndpointMock(
                  integrationKey,
                  integrationEndpointId
                );
                if (integrationPreview?.rows?.length) {
                  return integrationPreview.rows;
                }
              }
            }

            return [];
          };

          if (!isExternalField && value === undefined) {
            if (field.type === "select") {
              const staticOptions = sourceConfig.staticOptions ?? [];
              value =
                sourceConfig.manualDefaultValue !== undefined
                  ? sourceConfig.manualDefaultValue
                  : staticOptions[0] ?? "";
            } else {
              value =
                sourceConfig.manualDefaultValue !== undefined
                  ? coerceManualValueByFieldType(field.type, sourceConfig.manualDefaultValue)
                  : inferValueByFieldType(field.type);
            }
          }

          if (isExternalField) {
            const externalRows = resolveExternalRows();
            if (field.type === "dropdown") {
              const optionPath =
                field.sourceKind === "crm_field"
                  ? sourceConfig.crmFieldSlug ?? Object.keys(externalRows[0] ?? {})[0] ?? ""
                  : sourceConfig.integrationPath ?? Object.keys(externalRows[0] ?? {})[0] ?? "";
              const dropdownOptions = externalRows
                .map((row) => {
                  const rawValue = optionPath
                    ? readPathValue(row, optionPath) ?? row[optionPath]
                    : undefined;
                  return rawValue === undefined || rawValue === null ? "" : String(rawValue);
                })
                .filter((optionValue) => optionValue.trim().length > 0);
              if (value === undefined) {
                value = dropdownOptions[0] ?? null;
              }

              return {
                id: field.id,
                key: field.key,
                label: field.label,
                type: field.type,
                sourceKind: field.sourceKind,
                value,
                sourcePreview: {
                  mode: "dropdown",
                  optionPath,
                  options: dropdownOptions.slice(0, 20)
                }
              };
            }

            if (field.type === "mini_table") {
              if (value === undefined) {
                value = externalRows;
              }

              return {
                id: field.id,
                key: field.key,
                label: field.label,
                type: field.type,
                sourceKind: field.sourceKind,
                value,
                sourcePreview: {
                  mode: "mini_table",
                  columns: Object.keys(externalRows[0] ?? {}).slice(0, 8),
                  rowCount: externalRows.length
                }
              };
            }
          }

          if (value === undefined) {
            value = null;
          }

          return {
            id: field.id,
            key: field.key,
            label: field.label,
            type: field.type,
            sourceKind: field.sourceKind,
            value
          };
        });
        const formData = Object.fromEntries(
          resolvedFields.map((field) => [field.key, field.value])
        );
        return {
          ...formData,
          _kind: "mdr_form",
          _form_id: formId,
          _form_name: formName,
          _form_slug: formSlug,
          _requester_id: requesterId,
          _payload: requestPayload,
          _resolved_fields: resolvedFields,
          _form_data: formData,
          _resolved_at: new Date().toISOString()
        };
      }

      if (node.data.kind === "mdr_approval") {
        const mode = node.data.mdrApprovalMode === "parallel" ? "parallel" : "sequential";
        const assigneeMode = toMdrApprovalAssigneeMode(node.data.mdrApprovalAssigneeMode);
        const roles = sanitizeMdrApprovalRoles(node.data.mdrApprovalRoles);
        const users = sanitizeMdrApprovalUsers(node.data.mdrApprovalUsers);
        const upstreamNodeIds = collectUpstreamNodeIds(nodeId);
        const upstreamFormOutput = upstreamNodeIds
          .map((upstreamNodeId) => outputMap[upstreamNodeId])
          .find(
            (upstreamOutput) =>
              upstreamOutput?._kind === "mdr_form" &&
              typeof upstreamOutput._form_id === "string" &&
              upstreamOutput._form_id.trim().length > 0
          );
        const formId =
          typeof node.data.mdrApprovalFormId === "string" && node.data.mdrApprovalFormId.trim().length > 0
            ? node.data.mdrApprovalFormId
            : typeof upstreamFormOutput?._form_id === "string"
              ? upstreamFormOutput._form_id
              : "";
        const formName =
          typeof node.data.mdrApprovalFormName === "string" && node.data.mdrApprovalFormName.trim().length > 0
            ? node.data.mdrApprovalFormName
            : typeof upstreamFormOutput?._form_name === "string"
              ? upstreamFormOutput._form_name
              : "";
        const minApprovals =
          typeof node.data.mdrApprovalMinApprovals === "number" && Number.isFinite(node.data.mdrApprovalMinApprovals)
            ? Math.max(1, Math.round(node.data.mdrApprovalMinApprovals))
            : 1;
        const timeoutAction = toMdrApprovalTimeoutAction(node.data.mdrApprovalTimeoutAction);
        const mappedInput = resolveNodeMappingExpression(nodeId, outputMap) ?? {};
        const payloadDecision =
          mappedInput.approval_payload &&
          typeof mappedInput.approval_payload === "object" &&
          mappedInput.approval_payload !== null &&
          "decision" in mappedInput.approval_payload
            ? toMdrApprovalDecision(
                (mappedInput.approval_payload as Record<string, unknown>).decision
              )
            : null;
        const requestedDecision =
          toMdrApprovalDecision(mappedInput.approval_decision) ??
          payloadDecision ??
          toMdrApprovalDecision(mappedInput.decision) ??
          "approved";
        const didTimeout = requestedDecision === "timeout";
        const effectiveDecision: MdrApprovalDecision =
          requestedDecision === "timeout" && timeoutAction === "auto_reject"
            ? "rejected"
            : requestedDecision === "timeout" && timeoutAction === "continue_with_warning"
              ? "approved"
              : requestedDecision;
        const approved = effectiveDecision === "approved";
        return {
          _kind: "mdr_approval",
          _mode: mode,
          _assignee_mode: assigneeMode,
          _roles: roles,
          _users: users,
          _form_id: formId,
          _form_name: formName,
          _min_approvals: mode === "parallel" ? minApprovals : 1,
          _timeout_action: timeoutAction,
          _timed_out: didTimeout,
          _raw_decision: requestedDecision,
          _decision: effectiveDecision,
          _approved: approved,
          _status: approved ? "approved" : effectiveDecision,
          _subject:
            typeof mappedInput.approval_subject === "string"
              ? mappedInput.approval_subject
              : "MDR approval request",
          _payload: mappedInput.approval_payload ?? mappedInput
        };
      }

      if (node.data.kind === "mdr_notification") {
        const channels = Array.isArray(node.data.mdrNotificationChannels)
          ? node.data.mdrNotificationChannels.filter(
              (channel): channel is MdrNotificationChannel =>
                channel === "push" || channel === "email" || channel === "integration"
            )
          : [];
        return {
          _kind: "mdr_notification",
          _channels: channels,
          _delivered: channels.map((channel) => ({
            channel,
            status: "sent"
          }))
        };
      }

      const resolvedInput = resolveNodeMappingExpression(nodeId, outputMap);
      if (resolvedInput) {
        const normalized = toOutputRecord(resolvedInput);
        return {
          ...normalized,
          _kind: node.data.kind
        };
      }

      const upstreamNodeIds = collectUpstreamNodeIds(nodeId);
      const upstreamSources = upstreamNodeIds
        .map((upstreamNodeId) => outputMap[upstreamNodeId])
        .filter(Boolean)
        .map((outputRecord) => Object.keys(outputRecord))
        .flat();

      return {
        id: node.id,
        name: node.data.title,
        kind: node.data.kind,
        upstreamCount: upstreamNodeIds.length,
        upstreamFields: upstreamSources.slice(0, 12)
      };
    },
    [
      collectUpstreamNodeIds,
      externalDataSources,
      integrationRuntimeByNodeId,
      mappingAssignmentsByNodeId,
      nodes,
      resolveNodeMappingExpression
    ]
  );

  const validateNodeExecutionError = useCallback(
    (
      nodeId: string,
      output: Record<string, unknown>,
      outputMap: Record<string, Record<string, unknown>>
    ): string | null => {
      const node = nodes.find((item) => item.id === nodeId);
      if (!node) {
        return "Node not found.";
      }

      if (node.data.kind === "integration") {
        if (!node.data.integrationKey) {
          return "Integration secilmedi.";
        }

        const runtime = integrationRuntimeByNodeId[nodeId];
        if (!runtime?.isLoggedIn) {
          return "Integration login gerekli.";
        }

        if (!runtime.preview) {
          return "Endpoint calistirilmadi.";
        }
      }

      if (node.data.kind === "http") {
        const assignments = mappingAssignmentsByNodeId[nodeId] ?? {};
        const urlTokenOrValue = assignments.url;
        const resolvedUrl = urlTokenOrValue
          ? resolveTokenOrLiteral(urlTokenOrValue, outputMap)
          : output.url;

        if (typeof resolvedUrl !== "string" || resolvedUrl.trim().length === 0) {
          return "HTTP URL bos olamaz.";
        }

        if (!/^https?:\/\//i.test(resolvedUrl.trim())) {
          return "HTTP URL http:// veya https:// ile baslamali.";
        }
      }

      if (node.data.kind === "ai") {
        if (typeof node.data.aiModel !== "string" || node.data.aiModel.trim().length === 0) {
          return "AI model secilmedi.";
        }

        if (typeof node.data.aiOutputSchema === "string" && node.data.aiOutputSchema.trim().length > 0) {
          const parsedSchema = safeParseJsonObject(node.data.aiOutputSchema);
          if (!parsedSchema) {
            return "AI output schema gecerli JSON object olmali.";
          }
        }
      }

      if (node.data.kind === "mdr_form_step") {
        if (
          typeof node.data.mdrFormStepId !== "string" ||
          node.data.mdrFormStepId.trim().length === 0
        ) {
          return "MDR form step secilmedi.";
        }
      }

      if (node.data.kind === "mdr_form") {
        if (typeof node.data.mdrFormId !== "string" || node.data.mdrFormId.trim().length === 0) {
          return "MDR form secilmedi.";
        }

        const selectedForm = loadMdrFormRecordsFromStorage().find(
          (formRecord) => formRecord.id === node.data.mdrFormId
        );
        if (selectedForm) {
          const invalidSourceField = selectedForm.fields.find((field) => {
            if (!isExternalMdrFieldType(field.type)) {
              return false;
            }

            if (field.sourceKind !== "crm_field" && field.sourceKind !== "integration_field") {
              return true;
            }

            if (field.sourceKind === "crm_field") {
              if (!field.sourceConfig.crmTenantId || !field.sourceConfig.crmAppSlug || !field.sourceConfig.crmDataSourceId) {
                return true;
              }

              if (field.type === "dropdown" && !field.sourceConfig.crmFieldSlug) {
                return true;
              }

              return (
                field.sourceConfig.crmTenantId.trim().length === 0 ||
                field.sourceConfig.crmAppSlug.trim().length === 0 ||
                field.sourceConfig.crmDataSourceId.trim().length === 0
              );
            }

            if (field.sourceKind === "integration_field") {
              if (!field.sourceConfig.integrationKey || !field.sourceConfig.integrationEndpointId) {
                return true;
              }

              if (
                field.type === "dropdown" &&
                (!field.sourceConfig.integrationPath ||
                  field.sourceConfig.integrationPath.trim().length === 0)
              ) {
                return true;
              }

              return (
                field.sourceConfig.integrationKey.trim().length === 0 ||
                field.sourceConfig.integrationEndpointId.trim().length === 0
              );
            }

            return false;
          });
          if (invalidSourceField) {
            return `Form source config eksik: ${invalidSourceField.label}`;
          }
        }
      }

      if (node.data.kind === "mdr_approval") {
        const assigneeMode = toMdrApprovalAssigneeMode(node.data.mdrApprovalAssigneeMode);
        const roles = sanitizeMdrApprovalRoles(node.data.mdrApprovalRoles);
        const users = sanitizeMdrApprovalUsers(node.data.mdrApprovalUsers);
        if (
          (assigneeMode === "role" && roles.length === 0) ||
          (assigneeMode === "user" && users.length === 0) ||
          (assigneeMode === "mixed" && roles.length === 0 && users.length === 0)
        ) {
          return "MDR approval icin role veya kisi atamasi gerekli.";
        }

        const hasSelectedForm =
          typeof node.data.mdrApprovalFormId === "string" && node.data.mdrApprovalFormId.trim().length > 0;
        if (!hasSelectedForm) {
          const upstreamNodeIds = collectUpstreamNodeIds(nodeId);
          const hasFormContext = upstreamNodeIds.some((upstreamNodeId) => {
            const upstreamNode = nodes.find((item) => item.id === upstreamNodeId);
            return (
              upstreamNode?.data.kind === "mdr_form" ||
              (typeof upstreamNode?.data.mdrFormId === "string" &&
                upstreamNode.data.mdrFormId.trim().length > 0)
            );
          });
          if (!hasFormContext) {
            return "MDR approval icin form sec veya upstream MDR Form node bagla.";
          }
        }
      }

      if (node.data.kind === "mdr_notification") {
        const channels = Array.isArray(node.data.mdrNotificationChannels)
          ? node.data.mdrNotificationChannels.filter(
              (channel): channel is MdrNotificationChannel =>
                channel === "push" || channel === "email" || channel === "integration"
            )
          : [];
        if (channels.length === 0) {
          return "MDR notification icin en az bir kanal secilmeli.";
        }
      }

      if (node.data.kind === "wait") {
        const waitMode = toWaitNodeMode(node.data.waitMode);
        const waitDurationValue = sanitizeWaitDurationValue(node.data.waitDurationValue);
        if (waitDurationValue <= 0) {
          return "Wait duration 0'dan buyuk olmali.";
        }

        if (waitMode === "condition") {
          const waitOperator = toWaitConditionOperator(node.data.waitConditionOperator);
          const waitExpectedValue =
            typeof node.data.waitExpectedValue === "string" ? node.data.waitExpectedValue : "";
          if (waitOperator !== "exists" && waitExpectedValue.trim().length === 0) {
            return "Wait condition icin expected value gerekli.";
          }
        }

        if (waitMode === "event") {
          const waitEventName =
            typeof node.data.waitEventName === "string" ? node.data.waitEventName.trim() : "";
          if (waitEventName.length === 0) {
            return "Wait event mode icin event name gerekli.";
          }
        }
      }

      if (node.data.kind === "crm") {
        const resourceType: CrmNodeResourceType =
          node.data.crmResourceType === "template" ? "template" : "datasource";

        if (resourceType === "template") {
          if (!node.data.crmTemplateId) {
            return "Docyrus API template secilmedi.";
          }

          const assignments = mappingAssignmentsByNodeId[nodeId] ?? {};
          const templateVariables = getTemplateVariablesByTemplateId(node.data.crmTemplateId);
          const missingRequiredVariables = templateVariables.filter(
            (variableOption) =>
              variableOption.required &&
              (typeof assignments[`crm_tpl_${variableOption.key}`] !== "string" ||
                assignments[`crm_tpl_${variableOption.key}`].trim().length === 0)
          );

          if (missingRequiredVariables.length > 0) {
            return `Template required alanlari eksik: ${missingRequiredVariables
              .map((variableOption) => variableOption.label)
              .join(", ")}`;
          }
        } else {
          if (!node.data.crmDataSourceId) {
            return "Docyrus API datasource secilmedi.";
          }

          const operation: CrmNodeOperation = node.data.crmOperation ?? "read";
          if (operation === "write") {
            const assignments = mappingAssignmentsByNodeId[nodeId] ?? {};
            const hasDatasourceMapping = Object.keys(assignments).some(
              (fieldKey) => fieldKey.startsWith("crm_") && !fieldKey.startsWith("crm_tpl_")
            );
            if (!hasDatasourceMapping) {
              return "Docyrus API write icin en az bir field mapping gerekli.";
            }
          }
        }
      }

      const directErrorMessage =
        typeof output._error_message === "string"
          ? output._error_message
          : typeof output._error === "string"
            ? output._error
            : null;
      if (output._error === true || directErrorMessage) {
        return directErrorMessage ?? "Node execution returned an error.";
      }

      return null;
    },
    [collectUpstreamNodeIds, integrationRuntimeByNodeId, mappingAssignmentsByNodeId, nodes]
  );

  const runNodeWithErrorPolicy = useCallback(
    async (
      nodeId: string,
      outputMap: Record<string, Record<string, unknown>>
    ): Promise<NodeRunOutcome> => {
      const node = nodes.find((item) => item.id === nodeId);
      if (!node) {
        return {
          output: {
            _error: true,
            _error_message: "Node not found.",
            _node_id: nodeId
          },
          hasError: true,
          shouldStop: true,
          errorMessage: "Node not found."
        };
      }

      const policy = toNodeErrorPolicy(node.data.errorPolicy);
      const maxRetries = toNodeRetryCount(node.data.maxRetries);
      const retryDelayMs = toNodeRetryDelay(node.data.retryDelayMs);
      let finalErrorMessage = "Node execution failed.";
      let attempts = 0;

      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        attempts = attempt + 1;
        const output = buildNodeOutput(nodeId, outputMap);
        const errorMessage = validateNodeExecutionError(nodeId, output, outputMap);
        if (!errorMessage) {
          if (node.data.kind === "wait") {
            const simulatedWaitMs =
              typeof output._wait_simulated_ms === "number" && Number.isFinite(output._wait_simulated_ms)
                ? Math.max(0, Math.min(6000, Math.round(output._wait_simulated_ms)))
                : 0;
            if (simulatedWaitMs > 0) {
              await sleep(simulatedWaitMs);
            }
          }

          return {
            output,
            hasError: false,
            shouldStop: false
          };
        }

        finalErrorMessage = errorMessage;
        if (attempt < maxRetries) {
          await sleep(retryDelayMs);
        }
      }

      const errorPayload = buildNodeErrorPayload(node, finalErrorMessage, attempts);
      if (policy === "fallback") {
        const fallbackJson =
          typeof node.data.fallbackOutputJson === "string" ? node.data.fallbackOutputJson : "{}";
        const parsedFallback = parseFallbackOutput(fallbackJson);
        if (parsedFallback) {
          return {
            output: {
              ...parsedFallback,
              ...errorPayload,
              _error_handled: true,
              _error_policy: "fallback"
            },
            hasError: true,
            shouldStop: false,
            errorMessage: finalErrorMessage
          };
        }

        return {
          output: {
            ...errorPayload,
            _error_handled: true,
            _error_policy: "fallback",
            _fallback_error: "Fallback JSON invalid. Error payload used."
          },
          hasError: true,
          shouldStop: false,
          errorMessage: `${finalErrorMessage} | Fallback JSON invalid`
        };
      }

      if (policy === "continue") {
        return {
          output: {
            ...errorPayload,
            _error_handled: true,
            _error_policy: "continue"
          },
          hasError: true,
          shouldStop: false,
          errorMessage: finalErrorMessage
        };
      }

      return {
        output: {
          ...errorPayload,
          _error_handled: false,
          _error_policy: "stop"
        },
        hasError: true,
        shouldStop: true,
        errorMessage: finalErrorMessage
      };
    },
    [buildNodeOutput, nodes, validateNodeExecutionError]
  );

  const selectedNodeMappingAssignments = useMemo<Record<string, string>>(() => {
    if (!selectedConfigNode) {
      return {};
    }

    return mappingAssignmentsByNodeId[selectedConfigNode.id] ?? {};
  }, [mappingAssignmentsByNodeId, selectedConfigNode]);

  const selectedNodeInputFields = useMemo<MappingInputFieldOption[]>(() => {
    if (!selectedConfigNode) {
      return [];
    }

    return getNodeInputFields(selectedConfigNode, crmFieldOptions, crmTemplateVariables);
  }, [crmFieldOptions, crmTemplateVariables, selectedConfigNode]);

  const upstreamNodeSources = useMemo<MappingNodeSourceOption[]>(() => {
    if (!selectedConfigNode) {
      return [];
    }

    const sourceIds = collectUpstreamNodeIds(selectedConfigNode.id);
    const sourceOptions: MappingNodeSourceOption[] = [];
    const visitedSourceNodeIds = new Set<string>();

    sourceIds.forEach((sourceId) => {
      if (visitedSourceNodeIds.has(sourceId)) {
        return;
      }

      visitedSourceNodeIds.add(sourceId);
      const sourceNode = nodes.find((node) => node.id === sourceId);
      if (!sourceNode) {
        return;
      }

      let sourceOutput: Record<string, unknown> | null = nodeOutputByNodeId[sourceId] ?? null;
      const runtime = integrationRuntimeByNodeId[sourceId];
      if (!sourceOutput && runtime?.preview?.rows[0]) {
        sourceOutput = runtime.preview.rows[0] as Record<string, unknown>;
      }

      if (!sourceOutput && sourceNode.data.crmDataSourceId && sourceNode.data.crmAppSlug === EXTERNAL_APP_SLUG) {
        const externalSource = externalDataSources.find(
          (dataSource) => dataSource.id === sourceNode.data.crmDataSourceId
        );

        if (externalSource?.rows[0]) {
          sourceOutput = externalSource.rows[0] as Record<string, unknown>;
        }
      }

      if (!sourceOutput && sourceNode.data.crmDataSourceId) {
        const crmFields = getTenantDataSourceFields(sourceNode.data.crmDataSourceId);
        if (crmFields.length > 0) {
          sourceOutput = Object.fromEntries(crmFields.map((field) => [field.slug, `${field.type}_value`]));
        }
      }

      if (!sourceOutput && sourceNode.data.crmTemplateId) {
        const templateVariables = getTemplateVariablesByTemplateId(sourceNode.data.crmTemplateId);
        if (templateVariables.length > 0) {
          sourceOutput = Object.fromEntries(
            templateVariables.map((variableOption) => [
              variableOption.key,
              variableOption.sample ?? `${variableOption.type}_value`
            ])
          );
        }
      }

      if (!sourceOutput) {
        sourceOutput = {
          id: sourceNode.id,
          name: sourceNode.data.title,
          status: sourceNode.data.runStatus ?? "idle"
        };
      }

      const flattenedFields = flattenOutputFields(sourceOutput)
        .slice(0, 60)
        .map((field) => ({
          path: field.path,
          token: `{{${sourceId}.${field.path}}}`,
          sample: toSampleString(field.value),
          valueType: getValueType(field.value)
        }));

      sourceOptions.push({
        nodeId: sourceId,
        nodeTitle: sourceNode.data.title,
        nodeKind: sourceNode.data.kind,
        previewJson: JSON.stringify(sourceOutput, null, 2),
        fields: flattenedFields
      });
    });

    return sourceOptions;
  }, [
    collectUpstreamNodeIds,
    externalDataSources,
    integrationRuntimeByNodeId,
    nodeOutputByNodeId,
    nodes,
    selectedConfigNode
  ]);

  useEffect(() => {
    if (!selectedConfigNode) {
      setNodeOptionsPopoverPosition(null);
      return;
    }

    const updatePosition = () => {
      const nodeElement = document.querySelector(
        `.react-flow__node[data-id=\"${selectedConfigNode.id}\"]`
      ) as HTMLElement | null;

      if (!nodeElement) {
        setNodeOptionsPopoverPosition(null);
        return;
      }

      const rect = nodeElement.getBoundingClientRect();
      const estimatedWidth = 430;
      const estimatedHeight = Math.max(320, window.innerHeight - 20);
      const horizontalGap = 12;

      let nextX = rect.right + horizontalGap;
      let nextY = rect.top - 4;

      if (nextX + estimatedWidth > window.innerWidth - 10) {
        nextX = rect.left - estimatedWidth - horizontalGap;
      }
      if (nextX < 10) {
        nextX = 10;
      }

      if (nextY + estimatedHeight > window.innerHeight - 10) {
        nextY = window.innerHeight - estimatedHeight - 10;
      }
      if (nextY < 10) {
        nextY = 10;
      }

      setNodeOptionsPopoverPosition({ x: nextX, y: nextY });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [selectedConfigNode?.id, nodes]);

  useEffect(() => {
    if (!nodeContextMenu) {
      return;
    }

    const closeMenu = () => setNodeContextMenu(null);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNodeContextMenu(null);
      }
    };

    window.addEventListener("click", closeMenu);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [nodeContextMenu]);

  useEffect(() => {
    if (!nodeOutputPopover) {
      return;
    }

    const closePopoverOnOutsideClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      if (target.closest(".node-output-popover")) {
        return;
      }

      if (target.closest(".make-node-output-indicator")) {
        return;
      }

      setNodeOutputPopover(null);
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNodeOutputPopover(null);
      }
    };

    window.addEventListener("mousedown", closePopoverOnOutsideClick);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("mousedown", closePopoverOnOutsideClick);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [nodeOutputPopover]);

  useEffect(() => {
    if (!edgeFilterPopover) {
      return;
    }

    const closePopoverOnOutsideClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      if (target.closest(".edge-filter-popover")) {
        return;
      }

      if (target.closest(".edge-filter-trigger")) {
        return;
      }

      setEdgeFilterPopover(null);
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEdgeFilterPopover(null);
      }
    };

    window.addEventListener("mousedown", closePopoverOnOutsideClick);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("mousedown", closePopoverOnOutsideClick);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [edgeFilterPopover]);

  useEffect(() => {
    if (!nodeOutputPopover) {
      return;
    }

    const hasNode = nodes.some((node) => node.id === nodeOutputPopover.nodeId);
    if (!hasNode) {
      setNodeOutputPopover(null);
      return;
    }

    if (!nodeOutputByNodeId[nodeOutputPopover.nodeId]) {
      setNodeOutputPopover(null);
    }
  }, [nodeOutputByNodeId, nodeOutputPopover, nodes]);

  useEffect(() => {
    if (!edgeFilterPopover) {
      return;
    }

    const hasEdge = edges.some((edge) => edge.id === edgeFilterPopover.edgeId);
    if (!hasEdge) {
      setEdgeFilterPopover(null);
    }
  }, [edgeFilterPopover, edges]);

  useEffect(() => {
    if (!autoConnectPreview) {
      return;
    }

    const hasSource = nodes.some((node) => node.id === autoConnectPreview.source);
    const hasTarget = nodes.some((node) => node.id === autoConnectPreview.target);
    if (!hasSource || !hasTarget) {
      setAutoConnectPreview(null);
      return;
    }

    if (hasDirectEdgeBetween(edges, autoConnectPreview.source, autoConnectPreview.target)) {
      setAutoConnectPreview(null);
    }
  }, [autoConnectPreview, edges, nodes]);

  useEffect(() => {
    if (!focusedNodeId) {
      return;
    }

    if (!nodes.some((node) => node.id === focusedNodeId)) {
      setFocusedNodeId(null);
    }
  }, [focusedNodeId, nodes]);

  useEffect(() => {
    if (!isExternalDatasourceModalOpen) {
      return;
    }

    if (externalDataSources.length === 0) {
      setSelectedExternalDatasourceId(null);
      return;
    }

    const hasSelectedDatasource = selectedExternalDatasourceId
      ? externalDataSources.some((dataSource) => dataSource.id === selectedExternalDatasourceId)
      : false;

    if (!hasSelectedDatasource) {
      setSelectedExternalDatasourceId(externalDataSources[0].id);
    }
  }, [externalDataSources, isExternalDatasourceModalOpen, selectedExternalDatasourceId]);

  useEffect(() => {
    if (!selectedCrmExternalDatasource) {
      setCrmExternalLiveState({
        dataSourceId: null,
        isLoading: false,
        rows: []
      });
      return;
    }

    let cancelled = false;

    const refreshExternalDatasource = async () => {
      setCrmExternalLiveState({
        dataSourceId: selectedCrmExternalDatasource.id,
        isLoading: true,
        rows: selectedCrmExternalDatasource.rows
      });

      await sleep(540);
      const latestPreview = runIntegrationEndpointMock(
        selectedCrmExternalDatasource.integrationKey,
        selectedCrmExternalDatasource.endpointId
      );
      const sourceRows = latestPreview?.rows ?? selectedCrmExternalDatasource.rows;
      const transformedRows = applyMappingsToRows(sourceRows, selectedCrmExternalDatasource.mappings);

      if (cancelled) {
        return;
      }

      const nextSyncedAt = new Date().toISOString();
      setExternalDataSources((currentDataSources) =>
        currentDataSources.map((dataSource) => {
          if (dataSource.id !== selectedCrmExternalDatasource.id) {
            return dataSource;
          }

          return {
            ...dataSource,
            rows: transformedRows,
            lastSyncedAt: nextSyncedAt
          };
        })
      );

      setCrmExternalLiveState({
        dataSourceId: selectedCrmExternalDatasource.id,
        isLoading: false,
        rows: transformedRows
      });
    };

    void refreshExternalDatasource();

    return () => {
      cancelled = true;
    };
  }, [selectedCrmExternalDatasource?.id]);

  const findAutoConnectCandidate = useCallback(
    (draggedNode: WorkflowNode): AutoConnectPreviewState | null => {
      if (hasAnyEdge(draggedNode.id, edges)) {
        return null;
      }

      const workingNodes = nodes.map((node) => (node.id === draggedNode.id ? draggedNode : node));
      const draggingRect = getNodeRectById(draggedNode.id);
      const draggingCenter = getNodeCenter(draggedNode);

      let nearestCandidate: {
        source: string;
        target: string;
        distance: number;
      } | null = null;

      for (const candidateNode of workingNodes) {
        if (candidateNode.id === draggedNode.id) {
          continue;
        }
        if (hasDirectEdgeBetween(edges, draggedNode.id, candidateNode.id)) {
          continue;
        }

        const candidateRect = getNodeRectById(candidateNode.id);
        const candidateCenter = getNodeCenter(candidateNode);
        const distance = draggingRect && candidateRect
          ? getRectEdgeDistance(draggingRect, candidateRect)
          : Math.hypot(
              draggingCenter.x - candidateCenter.x,
              draggingCenter.y - candidateCenter.y
            );
        if (distance > AUTO_CONNECT_DISTANCE_PX) {
          continue;
        }

        const source = draggingRect && candidateRect
          ? draggingRect.left <= candidateRect.left
            ? draggedNode.id
            : candidateNode.id
          : draggingCenter.x <= candidateCenter.x
            ? draggedNode.id
            : candidateNode.id;
        const target = source === draggedNode.id ? candidateNode.id : draggedNode.id;
        if (source === target) {
          continue;
        }

        if (!nearestCandidate || distance < nearestCandidate.distance) {
          nearestCandidate = {
            source,
            target,
            distance
          };
        }
      }

      if (!nearestCandidate) {
        return null;
      }

      return {
        source: nearestCandidate.source,
        target: nearestCandidate.target
      };
    },
    [edges, nodes]
  );

  const handleNodeDrag = useCallback<NodeMouseHandler<WorkflowNode>>(
    (_event, node) => {
      setIsNodeDragActive(true);
      setFocusedNodeId(null);
      setNodeOutputPopover(null);
      setEdgeFilterPopover(null);
      const nextPreview = findAutoConnectCandidate(node);
      setAutoConnectPreview(nextPreview);
    },
    [findAutoConnectCandidate]
  );

  const handleNodeDragStop = useCallback<NodeMouseHandler<WorkflowNode>>(
    (_event, node) => {
      const nextPreview = autoConnectPreview ?? findAutoConnectCandidate(node);
      if (nextPreview) {
        setEdges((currentEdges) => {
          if (hasDirectEdgeBetween(currentEdges, nextPreview.source, nextPreview.target)) {
            return currentEdges;
          }

          const targetNode = nodes.find((item) => item.id === nextPreview.target);
          if (
            targetNode?.data.kind === "router" &&
            currentEdges.some((edge) => edge.target === nextPreview.target)
          ) {
            return currentEdges;
          }

          const edge = buildWorkflowEdge({
            source: nextPreview.source,
            sourceHandle: "out",
            target: nextPreview.target,
            targetHandle: "in"
          });
          if (!edge) {
            return currentEdges;
          }

          return addEdge(edge, currentEdges);
        });
      }

      setIsNodeDragActive(false);
      ignoreNextNodeClickRef.current = true;
      window.setTimeout(() => {
        ignoreNextNodeClickRef.current = false;
      }, 40);
      setAutoConnectPreview(null);
    },
    [autoConnectPreview, findAutoConnectCandidate, nodes, setEdges]
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      const edge = buildWorkflowEdge(connection);
      if (!edge) {
        return;
      }

      setEdges((currentEdges) => {
        const targetNode = nodes.find((node) => node.id === connection.target);
        if (
          targetNode?.data.kind === "router" &&
          currentEdges.some((currentEdge) => currentEdge.target === connection.target)
        ) {
          return currentEdges;
        }

        return addEdge(edge, currentEdges);
      });
    },
    [nodes, setEdges]
  );

  const updateEdgeFilterConfig = useCallback(
    (
      edgeId: string,
      updater: (currentConfig: EdgeFilterConfig) => EdgeFilterConfig
    ) => {
      setEdges((currentEdges) =>
        currentEdges.map((edge) => {
          if (edge.id !== edgeId) {
            return edge;
          }

          const currentConfig = normalizeEdgeFilterConfig(edge.data?.filter);
          return {
            ...edge,
            data: {
              ...edge.data,
              filter: updater(currentConfig)
            }
          };
        })
      );
    },
    [setEdges]
  );

  const handleEdgeFilterEnabledChange = useCallback(
    (edgeId: string, isEnabled: boolean) => {
      updateEdgeFilterConfig(edgeId, (currentConfig) => ({
        ...currentConfig,
        isEnabled
      }));
    },
    [updateEdgeFilterConfig]
  );

  const handleEdgeFilterSourcePathChange = useCallback(
    (edgeId: string, sourcePath: string) => {
      updateEdgeFilterConfig(edgeId, (currentConfig) => ({
        ...currentConfig,
        sourcePath
      }));
    },
    [updateEdgeFilterConfig]
  );

  const handleEdgeFilterOperatorChange = useCallback(
    (edgeId: string, operator: EdgeFilterOperator) => {
      updateEdgeFilterConfig(edgeId, (currentConfig) => ({
        ...currentConfig,
        operator
      }));
    },
    [updateEdgeFilterConfig]
  );

  const handleEdgeFilterValueChange = useCallback(
    (edgeId: string, value: string) => {
      updateEdgeFilterConfig(edgeId, (currentConfig) => ({
        ...currentConfig,
        value
      }));
    },
    [updateEdgeFilterConfig]
  );

  const handleEdgeFilterPriorityChange = useCallback(
    (edgeId: string, value: number) => {
      updateEdgeFilterConfig(edgeId, (currentConfig) => ({
        ...currentConfig,
        priority: sanitizeEdgeFilterPriority(value)
      }));
    },
    [updateEdgeFilterConfig]
  );

  const handleEdgeFilterReset = useCallback(
    (edgeId: string) => {
      updateEdgeFilterConfig(edgeId, () => createDefaultEdgeFilterConfig());
    },
    [updateEdgeFilterConfig]
  );

  const handleDropTemplateToCanvas = useCallback(
    (kind: WorkflowNodeKind, clientPoint: ClientPoint) => {
      if (!reactFlowInstance) {
        return;
      }

      const template = getNodeTemplate(kind);
      const position = reactFlowInstance.screenToFlowPosition(clientPoint);
      const node = {
        ...createNodeFromTemplate(template, position),
        selected: true
      };

      setNodes((currentNodes) =>
        currentNodes.map((currentNode) => ({ ...currentNode, selected: false })).concat(node)
      );
      setEdges((currentEdges) =>
        currentEdges.map((currentEdge) => ({
          ...currentEdge,
          selected: false
        }))
      );
    },
    [reactFlowInstance, setEdges, setNodes]
  );

  const handleCanvasClick = useCallback(() => {
    setNodeContextMenu(null);
    setAutoConnectPreview(null);
    setNodeOutputPopover(null);
    setEdgeFilterPopover(null);
    setFocusedNodeId(null);
  }, []);

  const handleNodeContextMenu = useCallback<NodeMouseHandler<WorkflowNode>>((event, node) => {
    event.preventDefault();
    setNodeOutputPopover(null);
    setEdgeFilterPopover(null);
    setNodeContextMenu({
      nodeId: node.id,
      x: event.clientX,
      y: event.clientY
    });
  }, []);

  const handleNodeClick = useCallback<NodeMouseHandler<WorkflowNode>>(
    (event, node) => {
      if (ignoreNextNodeClickRef.current) {
        return;
      }

      const clickTarget = event.target;
      if (clickTarget instanceof Element && clickTarget.closest(".make-node-output-indicator")) {
        const popupWidth = 420;
        const popupHeight = 470;
        let nextX = event.clientX + 10;
        let nextY = event.clientY + 10;

        if (nextX + popupWidth > window.innerWidth - 8) {
          nextX = window.innerWidth - popupWidth - 8;
        }
        if (nextY + popupHeight > window.innerHeight - 8) {
          nextY = window.innerHeight - popupHeight - 8;
        }
        if (nextX < 8) {
          nextX = 8;
        }
        if (nextY < 8) {
          nextY = 8;
        }

        setNodeOutputPopover({
          nodeId: node.id,
          x: nextX,
          y: nextY
        });
        setEdgeFilterPopover(null);
        setFocusedNodeId(null);
        setNodeContextMenu(null);
        return;
      }

      setFocusedNodeId(node.id);
      setNodeOutputPopover(null);
      setEdgeFilterPopover(null);
      setNodeContextMenu(null);
    },
    []
  );

  const setNodeRunStatus = useCallback(
    (
      nodeId: string,
      runStatus: "idle" | "running" | "success" | "error",
      errorMessage?: string
    ) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId) {
            return node;
          }

          return {
            ...node,
            data: {
              ...node.data,
              runStatus,
              lastErrorMessage: runStatus === "error" ? errorMessage ?? "Node failed." : undefined
            }
          };
        })
      );
    },
    [setNodes]
  );

  const updateIntegrationRuntime = useCallback(
    (nodeId: string, updater: (current: IntegrationRuntimeState) => IntegrationRuntimeState) => {
      setIntegrationRuntimeByNodeId((currentRuntimeMap) => {
        const currentRuntime = currentRuntimeMap[nodeId] ?? defaultIntegrationRuntime();
        return {
          ...currentRuntimeMap,
          [nodeId]: updater(currentRuntime)
        };
      });
    },
    []
  );

  const emitMdrAuditForNode = useCallback(
    (
      instanceId: string,
      node: WorkflowNode,
      output: Record<string, unknown>,
      outcome: NodeRunOutcome
    ) => {
      appendMdrAuditEvent({
        instanceId,
        nodeId: node.id,
        type: "step_entered",
        message: `${node.data.title} started`,
        status: outcome.hasError ? "error" : "success"
      });

      if (node.data.kind === "mdr_form") {
        const resolvedCount = Array.isArray(output._resolved_fields)
          ? output._resolved_fields.length
          : 0;
        appendMdrAuditEvent({
          instanceId,
          nodeId: node.id,
          type: "form_resolved",
          message: `Form resolved with ${resolvedCount} fields.`,
          status: "ok"
        });
      }

      if (node.data.kind === "mdr_approval") {
        const roles = Array.isArray(output._roles)
          ? output._roles.filter((value): value is string => typeof value === "string")
          : [];
        const users = Array.isArray(output._users)
          ? output._users.filter((value): value is string => typeof value === "string")
          : [];
        const assignee = [...roles, ...users].slice(0, 3).join(", ") || "N/A";
        appendMdrAuditEvent({
          instanceId,
          nodeId: node.id,
          type: "approval_requested",
          message: `Approval requested from ${assignee}`,
          assignee,
          status: "pending"
        });
        appendMdrAuditEvent({
          instanceId,
          nodeId: node.id,
          type: "approval_decision",
          message: `Decision: ${String(output._decision ?? "approved")}`,
          assignee,
          status: String(output._status ?? output._decision ?? "approved")
        });
        patchMdrRunInstance(instanceId, {
          assignee
        });
      }

      if (node.data.kind === "wait") {
        const waitMs =
          typeof output._wait_simulated_ms === "number" && Number.isFinite(output._wait_simulated_ms)
            ? output._wait_simulated_ms
            : 0;
        appendMdrAuditEvent({
          instanceId,
          nodeId: node.id,
          type: "wait_started",
          message: `Wait started (${Math.max(0, Math.round(waitMs / 1000))}s simulated).`,
          status: "waiting"
        });
        patchMdrRunInstance(instanceId, {
          status: "waiting",
          waitingSince: new Date().toISOString()
        });
        appendMdrAuditEvent({
          instanceId,
          nodeId: node.id,
          type: "wait_resumed",
          message: "Wait resumed, flow continued.",
          status: "running"
        });
        patchMdrRunInstance(instanceId, {
          status: "running",
          waitingSince: undefined
        });
      }

      if (outcome.hasError) {
        appendMdrAuditEvent({
          instanceId,
          nodeId: node.id,
          type: "node_failed",
          message: outcome.errorMessage ?? `${node.data.title} failed`,
          status: "failed"
        });
      }
    },
    [appendMdrAuditEvent, patchMdrRunInstance]
  );

  const handleRunSingleNode = useCallback(
    async (nodeId: string) => {
      if (isRunningAutomation) {
        return;
      }

      const node = nodes.find((item) => item.id === nodeId);
      if (!node) {
        return;
      }
      const instanceId = `single_${Date.now().toString(36)}_${nodeId}`;
      patchMdrRunInstance(instanceId, {
        status: "running",
        startedAt: new Date().toISOString(),
        currentNodeId: node.id,
        currentNodeTitle: node.data.title,
        waitingSince: undefined
      });
      appendMdrAuditEvent({
        instanceId,
        nodeId: node.id,
        type: "instance_started",
        message: `Single node run started for ${node.data.title}`,
        status: "running"
      });

      setNodeContextMenu(null);
      setNodeRunStatus(nodeId, "running");
      await sleep(520);
      const currentOutputSnapshot = nodeOutputByNodeId;
      const nodeOutcome = await runNodeWithErrorPolicy(nodeId, currentOutputSnapshot);
      setNodeOutputByNodeId((currentOutputMap) => ({
        ...currentOutputMap,
        [nodeId]: nodeOutcome.output
      }));
      setNodeOutputIndicatorByNodeId((currentIndicatorMap) => ({
        ...currentIndicatorMap,
        [nodeId]: true
      }));
      setNodeRunStatus(
        nodeId,
        nodeOutcome.hasError ? "error" : "success",
        nodeOutcome.errorMessage
      );
      emitMdrAuditForNode(instanceId, node, nodeOutcome.output, nodeOutcome);
      patchMdrRunInstance(instanceId, {
        status: nodeOutcome.hasError ? "failed" : "completed",
        currentNodeId: node.id,
        currentNodeTitle: node.data.title,
        waitingSince: undefined
      });
      appendMdrAuditEvent({
        instanceId,
        nodeId: node.id,
        type: nodeOutcome.hasError ? "instance_failed" : "instance_completed",
        message: nodeOutcome.hasError ? "Single node run failed." : "Single node run completed.",
        status: nodeOutcome.hasError ? "failed" : "completed"
      });
    },
    [
      appendMdrAuditEvent,
      emitMdrAuditForNode,
      isRunningAutomation,
      nodeOutputByNodeId,
      nodes,
      patchMdrRunInstance,
      runNodeWithErrorPolicy,
      setNodeRunStatus
    ]
  );

  const handleRunAutomation = useCallback(async () => {
    if (isRunningAutomation || nodes.length === 0) {
      return;
    }

    const instanceId = `run_${Date.now().toString(36)}`;
    const startedAt = new Date().toISOString();
    patchMdrRunInstance(instanceId, {
      status: "running",
      startedAt,
      waitingSince: undefined
    });
    appendMdrAuditEvent({
      instanceId,
      type: "instance_started",
      message: "Automation run started.",
      status: "running"
    });

    setNodeContextMenu(null);
    setIsRunningAutomation(true);
    setNodeOutputByNodeId({});
    setNodeOutputIndicatorByNodeId({});

    setNodes((currentNodes) =>
      currentNodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          runStatus: "idle",
          lastErrorMessage: undefined
        }
      }))
    );

    const executionOrder = buildExecutionOrder(nodes, edges);
    const executionIndexByNodeId = new Map(executionOrder.map((nodeId, index) => [nodeId, index]));
    const nodeById = new Map(nodes.map((node) => [node.id, node]));
    const incomingEdgeCountByNodeId = new Map<string, number>();
    const outgoingEdgesByNodeId = new Map<string, WorkflowEdge[]>();

    nodes.forEach((node) => {
      incomingEdgeCountByNodeId.set(node.id, 0);
      outgoingEdgesByNodeId.set(node.id, []);
    });

    edges.forEach((edge) => {
      if (!nodeById.has(edge.source) || !nodeById.has(edge.target) || edge.source === edge.target) {
        return;
      }

      incomingEdgeCountByNodeId.set(
        edge.target,
        (incomingEdgeCountByNodeId.get(edge.target) ?? 0) + 1
      );
      outgoingEdgesByNodeId.set(edge.source, [
        ...(outgoingEdgesByNodeId.get(edge.source) ?? []),
        edge
      ]);
    });

    const entryNodeIds = executionOrder.filter(
      (nodeId) => (incomingEdgeCountByNodeId.get(nodeId) ?? 0) === 0
    );
    const queue = entryNodeIds.length > 0 ? [...entryNodeIds] : [...executionOrder];
    const queuedNodeIds = new Set(queue);
    const executedNodeIds = new Set<string>();
    let outputMapSnapshot: Record<string, Record<string, unknown>> = {};
    let automationFailed = false;

    while (queue.length > 0) {
      const nodeId = queue.shift();
      if (!nodeId) {
        continue;
      }
      queuedNodeIds.delete(nodeId);
      if (executedNodeIds.has(nodeId)) {
        continue;
      }

      const node = nodeById.get(nodeId);
      if (!node) {
        continue;
      }

      patchMdrRunInstance(instanceId, {
        status: "running",
        currentNodeId: nodeId,
        currentNodeTitle: node.data.title,
        waitingSince: undefined
      });
      setNodeRunStatus(nodeId, "running");
      await sleep(420);
      const nodeOutcome = await runNodeWithErrorPolicy(nodeId, outputMapSnapshot);
      outputMapSnapshot = {
        ...outputMapSnapshot,
        [nodeId]: nodeOutcome.output
      };
      setNodeOutputByNodeId(outputMapSnapshot);
      setNodeRunStatus(
        nodeId,
        nodeOutcome.hasError ? "error" : "success",
        nodeOutcome.errorMessage
      );
      emitMdrAuditForNode(instanceId, node, nodeOutcome.output, nodeOutcome);
      executedNodeIds.add(nodeId);

      const outgoingEdges = outgoingEdgesByNodeId.get(nodeId) ?? [];
      const sortedOutgoingEdges = sortEdgesByPriority(outgoingEdges, executionIndexByNodeId);
      const eligibleOutgoingEdges = sortedOutgoingEdges.filter((edge) =>
        edgePassesFilter(edge, outputMapSnapshot)
      );

      eligibleOutgoingEdges.forEach((edge) => {
        const targetNodeId = edge.target;
        if (executedNodeIds.has(targetNodeId) || queuedNodeIds.has(targetNodeId)) {
          return;
        }

        queue.push(targetNodeId);
        queuedNodeIds.add(targetNodeId);
      });

      if (nodeOutcome.shouldStop) {
        automationFailed = true;
        break;
      }
      await sleep(130);
    }

    setIsRunningAutomation(false);
    patchMdrRunInstance(instanceId, {
      status: automationFailed ? "failed" : "completed",
      waitingSince: undefined
    });
    appendMdrAuditEvent({
      instanceId,
      type: automationFailed ? "instance_failed" : "instance_completed",
      message: automationFailed ? "Automation stopped due to node error." : "Automation completed.",
      status: automationFailed ? "failed" : "completed"
    });
  }, [
    appendMdrAuditEvent,
    edges,
    emitMdrAuditForNode,
    isRunningAutomation,
    nodes,
    patchMdrRunInstance,
    runNodeWithErrorPolicy,
    setNodeRunStatus,
    setNodes
  ]);

  const handleSelectIntegration = useCallback(
    (nodeId: string, integrationKey: string) => {
      const option = getIntegrationOption(integrationKey);
      if (!option) {
        return;
      }

      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "integration") {
            return node;
          }

          return {
            ...node,
            data: {
              ...node.data,
              title: option.label,
              subtitle: option.description,
              icon: option.icon,
              color: option.color,
              integrationKey: option.key
            }
          };
        })
      );

      updateIntegrationRuntime(nodeId, () => defaultIntegrationRuntime());
      setNodeOutputByNodeId((currentOutputMap) => {
        if (!(nodeId in currentOutputMap)) {
          return currentOutputMap;
        }

        const nextOutputMap = { ...currentOutputMap };
        delete nextOutputMap[nodeId];
        return nextOutputMap;
      });
    },
    [setNodes, updateIntegrationRuntime]
  );

  const handleLoginIntegration = useCallback(
    async (nodeId: string) => {
      const runtime = integrationRuntimeByNodeId[nodeId] ?? defaultIntegrationRuntime();
      if (runtime.isLoggedIn || runtime.isLoginPending) {
        return;
      }

      updateIntegrationRuntime(nodeId, (currentRuntime) => ({
        ...currentRuntime,
        isLoginPending: true
      }));

      await sleep(620);

      updateIntegrationRuntime(nodeId, (currentRuntime) => ({
        ...currentRuntime,
        isLoggedIn: true,
        isLoginPending: false
      }));
    },
    [integrationRuntimeByNodeId, updateIntegrationRuntime]
  );

  const handleRunIntegrationEndpoint = useCallback(
    async (nodeId: string, endpointId: string) => {
      const node = nodes.find((item) => item.id === nodeId);
      const integrationKey = node?.data.integrationKey;

      if (!node || node.data.kind !== "integration" || typeof integrationKey !== "string") {
        return;
      }

      const runtime = integrationRuntimeByNodeId[nodeId] ?? defaultIntegrationRuntime();
      if (!runtime.isLoggedIn) {
        return;
      }

      updateIntegrationRuntime(nodeId, (currentRuntime) => ({
        ...currentRuntime,
        endpointId,
        isEndpointRunning: true
      }));
      setNodeRunStatus(nodeId, "running");

      await sleep(700);

      const preview = runIntegrationEndpointMock(integrationKey, endpointId);
      updateIntegrationRuntime(nodeId, (currentRuntime) => ({
        ...currentRuntime,
        endpointId,
        isEndpointRunning: false,
        preview
      }));

      if (preview?.rows[0]) {
        setNodeOutputByNodeId((currentOutputMap) => ({
          ...currentOutputMap,
          [nodeId]: {
            ...preview.rows[0],
            _kind: "integration",
            _endpoint: endpointId,
            _integration_key: integrationKey
          }
        }));
      }

      setNodeRunStatus(nodeId, preview ? "success" : "idle");
    },
    [integrationRuntimeByNodeId, nodes, setNodeRunStatus, updateIntegrationRuntime]
  );

  const handleOpenExternalDatasourceMapping = useCallback(
    (nodeId: string) => {
      const node = nodes.find((item) => item.id === nodeId);
      if (!node || node.data.kind !== "integration" || !node.data.integrationKey) {
        return;
      }

      const runtime = integrationRuntimeByNodeId[nodeId] ?? defaultIntegrationRuntime();
      if (!runtime.preview) {
        return;
      }

      const integrationLabel = getIntegrationOption(node.data.integrationKey)?.label ?? node.data.title;

      setMappingModal({
        nodeId,
        tenantId: defaultTenantId,
        integrationKey: node.data.integrationKey,
        integrationLabel,
        endpointId: runtime.preview.endpointId,
        endpointLabel: runtime.preview.endpointLabel,
        rows: runtime.preview.rows,
        mappings: runtime.preview.fields.map((field) => ({
          sourceField: field.key,
          sourceType: field.type,
          targetColumn: toColumnSlug(field.key)
        })),
        datasourceName: `${integrationLabel} ${runtime.preview.endpointLabel}`
      });
    },
    [integrationRuntimeByNodeId, nodes]
  );

  const handleAssignMappingField = useCallback((nodeId: string, fieldKey: string, token: string) => {
    setMappingAssignmentsByNodeId((currentAssignments) => {
      const nextNodeAssignments = {
        ...(currentAssignments[nodeId] ?? {}),
        [fieldKey]: token
      };
      const nextAssignments = {
        ...currentAssignments,
        [nodeId]: nextNodeAssignments
      };

      setMappingExpressionByNodeId((currentExpressions) => ({
        ...currentExpressions,
        [nodeId]: JSON.stringify(nextNodeAssignments, null, 2)
      }));

      return nextAssignments;
    });
  }, []);

  const handleClearMappingField = useCallback((nodeId: string, fieldKey: string) => {
    setMappingAssignmentsByNodeId((currentAssignments) => {
      const currentNodeAssignments = currentAssignments[nodeId];
      if (!currentNodeAssignments || !(fieldKey in currentNodeAssignments)) {
        return currentAssignments;
      }

      const nextNodeAssignments = { ...currentNodeAssignments };
      delete nextNodeAssignments[fieldKey];

      const nextAssignments = { ...currentAssignments };
      if (Object.keys(nextNodeAssignments).length === 0) {
        delete nextAssignments[nodeId];
      } else {
        nextAssignments[nodeId] = nextNodeAssignments;
      }

      setMappingExpressionByNodeId((currentExpressions) => {
        const nextExpressions = { ...currentExpressions };
        if (Object.keys(nextNodeAssignments).length === 0) {
          delete nextExpressions[nodeId];
        } else {
          nextExpressions[nodeId] = JSON.stringify(nextNodeAssignments, null, 2);
        }
        return nextExpressions;
      });

      return nextAssignments;
    });
  }, []);

  const handleChangeCodePrompt = useCallback((nodeId: string, prompt: string) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "code") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            codePrompt: prompt
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeCodeScript = useCallback((nodeId: string, script: string) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "code") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            codeScript: script
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeAiModel = useCallback((nodeId: string, model: string) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "ai") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            aiModel: model
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeAiSystemPrompt = useCallback((nodeId: string, systemPrompt: string) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "ai") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            aiSystemPrompt: systemPrompt
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeAiOutputSchema = useCallback((nodeId: string, outputSchema: string) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "ai") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            aiOutputSchema: outputSchema
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeAiTemperature = useCallback((nodeId: string, temperature: number) => {
    const sanitizedTemperature = sanitizeAiTemperature(temperature);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "ai") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            aiTemperature: sanitizedTemperature
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeWaitMode = useCallback((nodeId: string, mode: WaitNodeMode) => {
    const sanitizedMode = toWaitNodeMode(mode);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "wait") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            waitMode: sanitizedMode,
            subtitle:
              sanitizedMode === "duration"
                ? "Pause flow for selected duration"
                : sanitizedMode === "condition"
                  ? "Wait until condition is met"
                  : "Wait for named event signal"
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeWaitDurationValue = useCallback((nodeId: string, value: number) => {
    const sanitizedValue = sanitizeWaitDurationValue(value);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "wait") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            waitDurationValue: sanitizedValue
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeWaitDurationUnit = useCallback((nodeId: string, unit: WaitDurationUnit) => {
    const sanitizedUnit = toWaitDurationUnit(unit);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "wait") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            waitDurationUnit: sanitizedUnit
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeWaitConditionOperator = useCallback(
    (nodeId: string, operator: WaitConditionOperator) => {
      const sanitizedOperator = toWaitConditionOperator(operator);
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "wait") {
            return node;
          }

          return {
            ...node,
            data: {
              ...node.data,
              waitConditionOperator: sanitizedOperator
            }
          };
        })
      );
    },
    [setNodes]
  );

  const handleChangeWaitExpectedValue = useCallback((nodeId: string, value: string) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "wait") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            waitExpectedValue: value
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeWaitEventName = useCallback((nodeId: string, eventName: string) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "wait") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            waitEventName: eventName
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeWaitEventTimeoutSeconds = useCallback((nodeId: string, timeoutSeconds: number) => {
    const sanitizedTimeout = sanitizeWaitEventTimeoutSeconds(timeoutSeconds);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "wait") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            waitEventTimeoutSeconds: sanitizedTimeout
          }
        };
      })
    );
  }, [setNodes]);

  const handleCreateFlowFromMdrForm = useCallback(
    (formId: string) => {
      const availableForms = loadMdrFormOptionsFromStorage();
      setMdrFormOptions(availableForms);
      const selectedForm = availableForms.find((formOption) => formOption.id === formId);
      if (!selectedForm) {
        return;
      }

      const rightMostX = nodes.reduce((maxX, node) => Math.max(maxX, node.position.x), 120);
      const laneY = 220;
      const formNode = createNodeFromTemplate(getNodeTemplate("mdr_form"), {
        x: rightMostX + 280,
        y: laneY
      });
      formNode.data = {
        ...formNode.data,
        title: `MDR Form: ${selectedForm.name}`,
        subtitle: selectedForm.slug,
        mdrFormId: selectedForm.id,
        mdrFormName: selectedForm.name,
        mdrFormSlug: selectedForm.slug
      };

      const approvalNode = createNodeFromTemplate(getNodeTemplate("mdr_approval"), {
        x: formNode.position.x + 300,
        y: laneY
      });
      approvalNode.data = {
        ...approvalNode.data,
        title: "MDR Approval",
        subtitle: buildMdrApprovalSubtitle(
          "sequential",
          "role",
          ["Team Lead"],
          [],
          selectedForm.name
        ),
        mdrApprovalAssigneeMode: "role",
        mdrApprovalRoles: ["Team Lead"],
        mdrApprovalUsers: [],
        mdrApprovalFormId: selectedForm.id,
        mdrApprovalFormName: selectedForm.name,
        mdrApprovalFormSlug: selectedForm.slug
      };

      const edge = buildWorkflowEdge({
        source: formNode.id,
        sourceHandle: "out",
        target: approvalNode.id,
        targetHandle: "in"
      });

      setNodes((currentNodes) =>
        currentNodes
          .map((node) => ({ ...node, selected: false }))
          .concat([
            { ...formNode, selected: true },
            { ...approvalNode, selected: false }
          ])
      );
      if (edge) {
        setEdges((currentEdges) =>
          currentEdges
            .map((currentEdge) => ({ ...currentEdge, selected: false }))
            .concat({ ...edge, selected: false })
        );
      }
      setFocusedNodeId(formNode.id);
      setNodeContextMenu(null);
      setNodeOutputPopover(null);
      setEdgeFilterPopover(null);
      setAutoConnectPreview(null);
    },
    [nodes, setEdges, setNodes]
  );

  const handleChangeMdrFormStep = useCallback((nodeId: string, stepId: string, stepName: string) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "mdr_form_step") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            mdrFormStepId: stepId,
            mdrFormStepName: stepName,
            subtitle: stepName ? `Form step: ${stepName}` : "Select form step"
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeMdrFormSelection = useCallback(
    (nodeId: string, formId: string, formName: string, formSlug: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "mdr_form") {
            return node;
          }

          return {
            ...node,
            data: {
              ...node.data,
              title: formName ? `MDR Form: ${formName}` : "MDR Form",
              subtitle: formSlug || "Select form",
              mdrFormId: formId,
              mdrFormName: formName,
              mdrFormSlug: formSlug
            }
          };
        })
      );
    },
    [setNodes]
  );

  const handleChangeMdrApprovalMode = useCallback((nodeId: string, mode: MdrApprovalMode) => {
    const sanitizedMode = toMdrApprovalMode(mode);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "mdr_approval") {
          return node;
        }

        const assigneeMode = toMdrApprovalAssigneeMode(node.data.mdrApprovalAssigneeMode);
        const roles = sanitizeMdrApprovalRoles(node.data.mdrApprovalRoles);
        const users = sanitizeMdrApprovalUsers(node.data.mdrApprovalUsers);
        const formName =
          typeof node.data.mdrApprovalFormName === "string" ? node.data.mdrApprovalFormName : "";

        return {
          ...node,
          data: {
            ...node.data,
            mdrApprovalMode: sanitizedMode,
            subtitle: buildMdrApprovalSubtitle(
              sanitizedMode,
              assigneeMode,
              roles,
              users,
              formName
            )
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeMdrApprovalAssigneeMode = useCallback(
    (nodeId: string, assigneeMode: MdrApprovalAssigneeMode) => {
      const normalizedMode = toMdrApprovalAssigneeMode(assigneeMode);
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "mdr_approval") {
            return node;
          }

          const mode = toMdrApprovalMode(node.data.mdrApprovalMode);
          const roles = sanitizeMdrApprovalRoles(node.data.mdrApprovalRoles);
          const users = sanitizeMdrApprovalUsers(node.data.mdrApprovalUsers);
          const formName =
            typeof node.data.mdrApprovalFormName === "string"
              ? node.data.mdrApprovalFormName
              : "";

          return {
            ...node,
            data: {
              ...node.data,
              mdrApprovalAssigneeMode: normalizedMode,
              subtitle: buildMdrApprovalSubtitle(
                mode,
                normalizedMode,
                roles,
                users,
                formName
              )
            }
          };
        })
      );
    },
    [setNodes]
  );

  const handleChangeMdrApprovalRoles = useCallback((nodeId: string, roles: string[]) => {
    const normalizedRoles = sanitizeMdrApprovalRoles(roles);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "mdr_approval") {
          return node;
        }

        const mode = toMdrApprovalMode(node.data.mdrApprovalMode);
        const assigneeMode = toMdrApprovalAssigneeMode(node.data.mdrApprovalAssigneeMode);
        const users = sanitizeMdrApprovalUsers(node.data.mdrApprovalUsers);
        const formName =
          typeof node.data.mdrApprovalFormName === "string"
            ? node.data.mdrApprovalFormName
            : "";

        return {
          ...node,
          data: {
            ...node.data,
            mdrApprovalRoles: normalizedRoles,
            subtitle: buildMdrApprovalSubtitle(
              mode,
              assigneeMode,
              normalizedRoles,
              users,
              formName
            )
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeMdrApprovalUsers = useCallback(
    (nodeId: string, userIds: string[]) => {
      const normalizedUserIds = sanitizeMdrApprovalUsers(userIds);
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "mdr_approval") {
            return node;
          }

          const mode = toMdrApprovalMode(node.data.mdrApprovalMode);
          const assigneeMode = toMdrApprovalAssigneeMode(node.data.mdrApprovalAssigneeMode);
          const roles = sanitizeMdrApprovalRoles(node.data.mdrApprovalRoles);
          const formName =
            typeof node.data.mdrApprovalFormName === "string"
              ? node.data.mdrApprovalFormName
              : "";

          return {
            ...node,
            data: {
              ...node.data,
              mdrApprovalUsers: normalizedUserIds,
              subtitle: buildMdrApprovalSubtitle(
                mode,
                assigneeMode,
                roles,
                normalizedUserIds,
                formName
              )
            }
          };
        })
      );
    },
    [setNodes]
  );

  const handleChangeMdrApprovalForm = useCallback(
    (nodeId: string, formId: string, formName: string, formSlug: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "mdr_approval") {
            return node;
          }

          const mode = toMdrApprovalMode(node.data.mdrApprovalMode);
          const assigneeMode = toMdrApprovalAssigneeMode(node.data.mdrApprovalAssigneeMode);
          const roles = sanitizeMdrApprovalRoles(node.data.mdrApprovalRoles);
          const users = sanitizeMdrApprovalUsers(node.data.mdrApprovalUsers);

          return {
            ...node,
            data: {
              ...node.data,
              mdrApprovalFormId: formId,
              mdrApprovalFormName: formName,
              mdrApprovalFormSlug: formSlug,
              subtitle: buildMdrApprovalSubtitle(
                mode,
                assigneeMode,
                roles,
                users,
                formName
              )
            }
          };
        })
      );
    },
    [setNodes]
  );

  const handleChangeMdrApprovalMinApprovals = useCallback((nodeId: string, minApprovals: number) => {
    const sanitized = sanitizeMdrApprovalMinApprovals(minApprovals);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "mdr_approval") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            mdrApprovalMinApprovals: sanitized
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeMdrApprovalSlaMinutes = useCallback((nodeId: string, slaMinutes: number) => {
    const sanitized = sanitizeMdrApprovalSlaMinutes(slaMinutes);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId || node.data.kind !== "mdr_approval") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            mdrApprovalSlaMinutes: sanitized
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeMdrApprovalTimeoutAction = useCallback(
    (nodeId: string, timeoutAction: MdrApprovalTimeoutAction) => {
      const sanitized = toMdrApprovalTimeoutAction(timeoutAction);
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "mdr_approval") {
            return node;
          }

          return {
            ...node,
            data: {
              ...node.data,
              mdrApprovalTimeoutAction: sanitized
            }
          };
        })
      );
    },
    [setNodes]
  );

  const handleChangeMdrNotificationChannels = useCallback(
    (nodeId: string, channels: MdrNotificationChannel[]) => {
      const sanitized = sanitizeMdrNotificationChannels(channels);
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "mdr_notification") {
            return node;
          }

          return {
            ...node,
            data: {
              ...node.data,
              mdrNotificationChannels: sanitized
            }
          };
        })
      );
    },
    [setNodes]
  );

  const handleGenerateCodeWithAi = useCallback(
    async (nodeId: string, prompt: string) => {
      const node = nodes.find((item) => item.id === nodeId);
      if (!node || node.data.kind !== "code") {
        return;
      }

      let shouldGenerate = false;
      setCodeAiGeneratingByNodeId((currentMap) => {
        if (currentMap[nodeId]) {
          return currentMap;
        }
        shouldGenerate = true;
        return {
          ...currentMap,
          [nodeId]: true
        };
      });

      if (!shouldGenerate) {
        return;
      }

      const effectivePrompt = makeCodePromptSummary(prompt);
      await sleep(460);

      const aiScript = buildAiCodeScript(effectivePrompt);
      setNodes((currentNodes) =>
        currentNodes.map((currentNode) => {
          if (currentNode.id !== nodeId || currentNode.data.kind !== "code") {
            return currentNode;
          }

          return {
            ...currentNode,
            data: {
              ...currentNode.data,
              codePrompt: effectivePrompt,
              codeScript: aiScript
            }
          };
        })
      );

      setCodeAiGeneratingByNodeId((currentMap) => ({
        ...currentMap,
        [nodeId]: false
      }));
    },
    [nodes, setNodes]
  );

  const handleChangeNodeErrorPolicy = useCallback((nodeId: string, policy: NodeErrorPolicy) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId) {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            errorPolicy: policy
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeNodeMaxRetries = useCallback((nodeId: string, retries: number) => {
    const sanitized = toNodeRetryCount(retries);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId) {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            maxRetries: sanitized
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeNodeRetryDelay = useCallback((nodeId: string, delayMs: number) => {
    const sanitized = toNodeRetryDelay(delayMs);
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId) {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            retryDelayMs: sanitized
          }
        };
      })
    );
  }, [setNodes]);

  const handleChangeNodeFallbackOutput = useCallback((nodeId: string, fallbackJson: string) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) => {
        if (node.id !== nodeId) {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            fallbackOutputJson: fallbackJson
          }
        };
      })
    );
  }, [setNodes]);

  const handleMappingModalChange = useCallback((index: number, value: string) => {
    setMappingModal((currentModal) => {
      if (!currentModal) {
        return null;
      }

      return {
        ...currentModal,
        mappings: currentModal.mappings.map((mapping, mappingIndex) => {
          if (mappingIndex !== index) {
            return mapping;
          }

          return {
            ...mapping,
            targetColumn: value
          };
        })
      };
    });
  }, []);

  const handleRemoveMappingModalRow = useCallback((index: number) => {
    setMappingModal((currentModal) => {
      if (!currentModal) {
        return null;
      }

      return {
        ...currentModal,
        mappings: currentModal.mappings.filter((_, mappingIndex) => mappingIndex !== index)
      };
    });
  }, []);

  const handleConfirmExternalDatasourceMapping = useCallback(() => {
    if (!mappingModal) {
      return;
    }

    const normalizedDatasourceName = mappingModal.datasourceName.trim();
    if (!normalizedDatasourceName || mappingModal.mappings.length === 0) {
      return;
    }

    const cleanedMappings = normalizeMappings(mappingModal.mappings);
    const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const dataSourceId = `ext_ds_${suffix}`;
    const dataSourceSlug = `${toColumnSlug(normalizedDatasourceName)}_${suffix.slice(-4)}`;
    const rows = applyMappingsToRows(mappingModal.rows, cleanedMappings);
    const now = new Date().toISOString();

    const newBinding: ExternalDatasourceBinding = {
      id: dataSourceId,
      nodeId: mappingModal.nodeId,
      name: normalizedDatasourceName,
      tenantId: mappingModal.tenantId,
      appId: EXTERNAL_APP_ID,
      appSlug: EXTERNAL_APP_SLUG,
      dataSourceSlug,
      integrationKey: mappingModal.integrationKey,
      integrationLabel: mappingModal.integrationLabel,
      endpointId: mappingModal.endpointId,
      endpointLabel: mappingModal.endpointLabel,
      mappings: cleanedMappings,
      rows,
      lastSyncedAt: now
    };

    setExternalDataSources((currentDataSources) => {
      const filtered = currentDataSources.filter(
        (dataSource) =>
          !(dataSource.nodeId === mappingModal.nodeId && dataSource.endpointId === mappingModal.endpointId)
      );
      return [newBinding, ...filtered];
    });

    updateIntegrationRuntime(mappingModal.nodeId, (currentRuntime) => ({
      ...currentRuntime,
      boundExternalDatasourceId: newBinding.id
    }));

    setMappingModal(null);
    setIsExternalDatasourceModalOpen(true);
    setSelectedExternalDatasourceId(newBinding.id);
  }, [mappingModal, updateIntegrationRuntime]);

  const clearNodeMappings = useCallback((nodeId: string) => {
    setMappingAssignmentsByNodeId((currentAssignments) => {
      const nextAssignments = { ...currentAssignments };
      delete nextAssignments[nodeId];
      return nextAssignments;
    });
    setMappingExpressionByNodeId((currentExpressions) => {
      const nextExpressions = { ...currentExpressions };
      delete nextExpressions[nodeId];
      return nextExpressions;
    });
  }, []);

  const handleSetCrmResourceType = useCallback(
    (nodeId: string, resourceType: CrmNodeResourceType) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "crm") {
            return node;
          }

          const effectiveOperation: CrmNodeOperation =
            resourceType === "template" ? "write" : node.data.crmOperation === "write" ? "write" : "read";
          const tenantName =
            node.data.crmTenantId && findTenantById(node.data.crmTenantId)
              ? findTenantById(node.data.crmTenantId)?.name
              : null;
          const subtitle =
            resourceType === "template"
              ? tenantName
                ? `Template / Tenant: ${tenantName}`
                : `${crmResourceTypeLabel(resourceType)} mode`
              : node.data.crmDataSourceSlug
                ? `${crmOperationLabel(effectiveOperation)} / ${node.data.crmDataSourceSlug}`
                : `Mode: ${crmOperationLabel(effectiveOperation)}`;

          return {
            ...node,
            data: {
              ...node.data,
              title: "Docyrus API",
              subtitle,
              icon: "CM",
              color: "#db2777",
              crmResourceType: resourceType,
              crmOperation: effectiveOperation,
              crmAppId: resourceType === "datasource" ? node.data.crmAppId : undefined,
              crmAppSlug: resourceType === "datasource" ? node.data.crmAppSlug : undefined,
              crmAppName: resourceType === "datasource" ? node.data.crmAppName : undefined,
              crmDataSourceId: resourceType === "datasource" ? node.data.crmDataSourceId : undefined,
              crmDataSourceSlug: resourceType === "datasource" ? node.data.crmDataSourceSlug : undefined,
              crmDataSourceAppSlug:
                resourceType === "datasource" ? node.data.crmDataSourceAppSlug : undefined,
              crmTemplateId: resourceType === "template" ? node.data.crmTemplateId : undefined,
              crmTemplateName: resourceType === "template" ? node.data.crmTemplateName : undefined,
              crmTemplateSlug: resourceType === "template" ? node.data.crmTemplateSlug : undefined,
              crmTemplateType: resourceType === "template" ? node.data.crmTemplateType : undefined
            }
          };
        })
      );

      clearNodeMappings(nodeId);
    },
    [clearNodeMappings, setNodes]
  );

  const handleSetCrmOperation = useCallback(
    (nodeId: string, operation: CrmNodeOperation) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "crm") {
            return node;
          }

          const resourceType: CrmNodeResourceType =
            node.data.crmResourceType === "template" ? "template" : "datasource";
          const effectiveOperation = resourceType === "template" ? "write" : operation;
          const subtitle =
            resourceType === "template"
              ? node.data.crmTemplateName
                ? `Template / ${node.data.crmTemplateName}`
                : "Template mode"
              : node.data.crmDataSourceSlug
                ? `${crmOperationLabel(effectiveOperation)} / ${node.data.crmDataSourceSlug}`
                : `Mode: ${crmOperationLabel(effectiveOperation)}`;

          return {
            ...node,
            data: {
              ...node.data,
              crmResourceType: resourceType,
              crmOperation: effectiveOperation,
              subtitle
            }
          };
        })
      );

      clearNodeMappings(nodeId);
    },
    [clearNodeMappings, setNodes]
  );

  const handleSelectCrmTenant = useCallback(
    (nodeId: string, tenantId: string) => {
      const tenantOption = findTenantById(tenantId);
      if (!tenantOption) {
        return;
      }

      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "crm") {
            return node;
          }

          const resourceType: CrmNodeResourceType =
            node.data.crmResourceType === "template" ? "template" : "datasource";
          const operation: CrmNodeOperation =
            resourceType === "template" ? "write" : node.data.crmOperation === "write" ? "write" : "read";

          return {
            ...node,
            data: {
              ...node.data,
              title: "Docyrus API",
              subtitle:
                resourceType === "template"
                  ? `Template / Tenant: ${tenantOption.name}`
                  : `Mode: ${crmOperationLabel(operation)} / Tenant: ${tenantOption.name}`,
              icon: "CM",
              color: "#db2777",
              crmResourceType: resourceType,
              crmOperation: operation,
              crmTenantId: tenantOption.id,
              crmAppId: undefined,
              crmAppSlug: undefined,
              crmAppName: undefined,
              crmDataSourceId: undefined,
              crmDataSourceSlug: undefined,
              crmDataSourceAppSlug: undefined,
              crmTemplateId: undefined,
              crmTemplateName: undefined,
              crmTemplateSlug: undefined,
              crmTemplateType: undefined
            }
          };
        })
      );

      clearNodeMappings(nodeId);
    },
    [clearNodeMappings, setNodes]
  );

  const handleSelectCrmApp = useCallback(
    (nodeId: string, appSlug: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "crm" || !node.data.crmTenantId) {
            return node;
          }

          const resourceType: CrmNodeResourceType =
            node.data.crmResourceType === "template" ? "template" : "datasource";
          if (resourceType !== "datasource") {
            return node;
          }

          const operation: CrmNodeOperation = node.data.crmOperation ?? "read";

          if (appSlug === EXTERNAL_APP_SLUG) {
            return {
              ...node,
              data: {
                ...node.data,
                title: "Docyrus API",
                subtitle: `Mode: ${crmOperationLabel(operation)} / App: External Datasource`,
                icon: "CM",
                color: "#db2777",
                crmResourceType: "datasource",
                crmOperation: operation,
                crmAppId: EXTERNAL_APP_ID,
                crmAppSlug: EXTERNAL_APP_SLUG,
                crmAppName: "External Datasource",
                crmDataSourceId: undefined,
                crmDataSourceSlug: undefined,
                crmDataSourceAppSlug: undefined,
                crmTemplateId: undefined,
                crmTemplateName: undefined,
                crmTemplateSlug: undefined,
                crmTemplateType: undefined
              }
            };
          }

          const appOption = findTenantAppBySlug(node.data.crmTenantId, appSlug);
          if (!appOption) {
            return node;
          }

          return {
            ...node,
            data: {
              ...node.data,
              title: "Docyrus API",
              subtitle: `Mode: ${crmOperationLabel(operation)} / App: ${appOption.name}`,
              icon: "CM",
              color: "#db2777",
              crmResourceType: "datasource",
              crmOperation: operation,
              crmAppId: appOption.id,
              crmAppSlug: appOption.slug,
              crmAppName: appOption.name,
              crmDataSourceId: undefined,
              crmDataSourceSlug: undefined,
              crmDataSourceAppSlug: undefined,
              crmTemplateId: undefined,
              crmTemplateName: undefined,
              crmTemplateSlug: undefined,
              crmTemplateType: undefined
            }
          };
        })
      );

      clearNodeMappings(nodeId);
    },
    [clearNodeMappings, setNodes]
  );

  const handleSelectCrmDataSource = useCallback(
    (nodeId: string, dataSourceId: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "crm") {
            return node;
          }

          const resourceType: CrmNodeResourceType =
            node.data.crmResourceType === "template" ? "template" : "datasource";
          if (resourceType !== "datasource") {
            return node;
          }

          const operation: CrmNodeOperation = node.data.crmOperation ?? "read";

          if (node.data.crmAppSlug === EXTERNAL_APP_SLUG) {
            const externalBinding = externalDataSources.find((dataSource) => dataSource.id === dataSourceId);
            if (!externalBinding) {
              return node;
            }

            return {
              ...node,
              data: {
                ...node.data,
                title: `Docyrus API: ${externalBinding.name}`,
                subtitle: `${crmOperationLabel(operation)} / external_datasource / ${externalBinding.dataSourceSlug}`,
                icon: "CM",
                color: "#db2777",
                crmResourceType: "datasource",
                crmOperation: operation,
                crmTenantId: externalBinding.tenantId,
                crmAppId: EXTERNAL_APP_ID,
                crmAppSlug: EXTERNAL_APP_SLUG,
                crmAppName: "External Datasource",
                crmDataSourceId: externalBinding.id,
                crmDataSourceSlug: externalBinding.dataSourceSlug,
                crmDataSourceAppSlug: EXTERNAL_APP_SLUG,
                crmTemplateId: undefined,
                crmTemplateName: undefined,
                crmTemplateSlug: undefined,
                crmTemplateType: undefined
              }
            };
          }

          const dataSourceOption = findTenantDataSourceById(dataSourceId);
          if (!dataSourceOption) {
            return node;
          }

          const tenantId = node.data.crmTenantId ?? dataSourceOption.tenantId;
          const appOption = findTenantAppBySlug(tenantId, dataSourceOption.appSlug);

          return {
            ...node,
            data: {
              ...node.data,
              title: `Docyrus API: ${dataSourceOption.name}`,
              subtitle: `${crmOperationLabel(operation)} / ${dataSourceOption.appSlug} / ${dataSourceOption.dataSourceSlug}`,
              icon: "CM",
              color: "#db2777",
              crmResourceType: "datasource",
              crmOperation: operation,
              crmTenantId: tenantId,
              crmAppId: appOption?.id ?? node.data.crmAppId,
              crmAppSlug: dataSourceOption.appSlug,
              crmAppName: appOption?.name ?? node.data.crmAppName,
              crmDataSourceId: dataSourceOption.dataSourceId,
              crmDataSourceSlug: dataSourceOption.dataSourceSlug,
              crmDataSourceAppSlug: dataSourceOption.appSlug,
              crmTemplateId: undefined,
              crmTemplateName: undefined,
              crmTemplateSlug: undefined,
              crmTemplateType: undefined
            }
          };
        })
      );

      clearNodeMappings(nodeId);
    },
    [clearNodeMappings, externalDataSources, setNodes]
  );

  const handleSelectCrmTemplate = useCallback(
    (nodeId: string, templateId: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          if (node.id !== nodeId || node.data.kind !== "crm") {
            return node;
          }

          const templateOption = findTenantTemplateById(templateId);
          if (!templateOption) {
            return node;
          }

          return {
            ...node,
            data: {
              ...node.data,
              title: `Docyrus API Template: ${templateOption.name}`,
              subtitle: `Template / ${templateOption.templateType} / ${templateOption.slug}`,
              icon: "CM",
              color: "#db2777",
              crmResourceType: "template",
              crmOperation: "write",
              crmTenantId: node.data.crmTenantId ?? templateOption.tenantId,
              crmAppId: undefined,
              crmAppSlug: undefined,
              crmAppName: undefined,
              crmDataSourceId: undefined,
              crmDataSourceSlug: undefined,
              crmDataSourceAppSlug: undefined,
              crmTemplateId: templateOption.templateId,
              crmTemplateName: templateOption.name,
              crmTemplateSlug: templateOption.slug,
              crmTemplateType: templateOption.templateType
            }
          };
        })
      );

      clearNodeMappings(nodeId);
    },
    [clearNodeMappings, setNodes]
  );

  const handleDeleteSelection = useCallback(() => {
    if (selectedNodeIds.size === 0 && selectedEdgeIds.size === 0) {
      return;
    }

    setNodes((currentNodes) => currentNodes.filter((node) => !selectedNodeIds.has(node.id)));
    setEdges((currentEdges) =>
      currentEdges.filter(
        (edge) =>
          !selectedEdgeIds.has(edge.id) &&
          !selectedNodeIds.has(edge.source) &&
          !selectedNodeIds.has(edge.target)
      )
    );

    if (selectedNodeIds.size > 0) {
      setIntegrationRuntimeByNodeId((currentRuntimeMap) => {
        const nextRuntimeMap: Record<string, IntegrationRuntimeState> = {};
        Object.entries(currentRuntimeMap).forEach(([nodeId, runtime]) => {
          if (!selectedNodeIds.has(nodeId)) {
            nextRuntimeMap[nodeId] = runtime;
          }
        });
        return nextRuntimeMap;
      });
      setCodeAiGeneratingByNodeId((currentGeneratingMap) => {
        const nextGeneratingMap: Record<string, boolean> = {};
        Object.entries(currentGeneratingMap).forEach(([nodeId, isGenerating]) => {
          if (!selectedNodeIds.has(nodeId)) {
            nextGeneratingMap[nodeId] = isGenerating;
          }
        });
        return nextGeneratingMap;
      });
      setMappingExpressionByNodeId((currentExpressions) => {
        const nextExpressions: Record<string, string> = {};
        Object.entries(currentExpressions).forEach(([nodeId, expression]) => {
          if (!selectedNodeIds.has(nodeId)) {
            nextExpressions[nodeId] = expression;
          }
        });
        return nextExpressions;
      });
      setMappingAssignmentsByNodeId((currentAssignments) => {
        const nextAssignments: Record<string, Record<string, string>> = {};
        Object.entries(currentAssignments).forEach(([nodeId, assignments]) => {
          if (!selectedNodeIds.has(nodeId)) {
            nextAssignments[nodeId] = assignments;
          }
        });
        return nextAssignments;
      });
      setNodeOutputByNodeId((currentOutputMap) => {
        const nextOutputMap: Record<string, Record<string, unknown>> = {};
        Object.entries(currentOutputMap).forEach(([nodeId, outputValue]) => {
          if (!selectedNodeIds.has(nodeId)) {
            nextOutputMap[nodeId] = outputValue;
          }
        });
        return nextOutputMap;
      });
      setNodeOutputIndicatorByNodeId((currentIndicatorMap) => {
        const nextIndicatorMap: Record<string, boolean> = {};
        Object.entries(currentIndicatorMap).forEach(([nodeId, hasIndicator]) => {
          if (!selectedNodeIds.has(nodeId)) {
            nextIndicatorMap[nodeId] = hasIndicator;
          }
        });
        return nextIndicatorMap;
      });

      setExternalDataSources((currentDataSources) =>
        currentDataSources.filter((dataSource) => !selectedNodeIds.has(dataSource.nodeId))
      );
    }

    setNodeContextMenu(null);
    setNodeOptionsPopoverPosition(null);
    setNodeOutputPopover((currentPopover) =>
      currentPopover && selectedNodeIds.has(currentPopover.nodeId) ? null : currentPopover
    );
    setEdgeFilterPopover((currentPopover) => {
      if (!currentPopover) {
        return null;
      }

      if (selectedEdgeIds.has(currentPopover.edgeId)) {
        return null;
      }

      const edge = edges.find((currentEdge) => currentEdge.id === currentPopover.edgeId);
      if (!edge) {
        return null;
      }

      if (selectedNodeIds.has(edge.source) || selectedNodeIds.has(edge.target)) {
        return null;
      }

      return currentPopover;
    });
    setAutoConnectPreview(null);
    setIsNodeDragActive(false);
    if (focusedNodeId && selectedNodeIds.has(focusedNodeId)) {
      setFocusedNodeId(null);
    }
  }, [edges, focusedNodeId, selectedEdgeIds, selectedNodeIds, setEdges, setNodes]);

  const handleClearCanvas = useCallback(() => {
    setNodes([]);
    setEdges([]);
    setNodeContextMenu(null);
    setNodeOptionsPopoverPosition(null);
    setNodeOutputPopover(null);
    setEdgeFilterPopover(null);
    setAutoConnectPreview(null);
    setFocusedNodeId(null);
    setIsNodeDragActive(false);
    setIsRunningAutomation(false);
    setIntegrationRuntimeByNodeId({});
    setCodeAiGeneratingByNodeId({});
    setMappingExpressionByNodeId({});
    setMappingAssignmentsByNodeId({});
    setNodeOutputByNodeId({});
    setNodeOutputIndicatorByNodeId({});
    setMappingModal(null);
    setExternalDataSources([]);
    setSelectedExternalDatasourceId(null);
    setIsExternalDatasourceModalOpen(false);
  }, [setEdges, setNodes]);

  const handleApplyAutomationTemplate = useCallback(
    (templateId: string) => {
      const template = getAutomationTemplateById(templateId);
      if (!template) {
        return;
      }

      const templateGraph = createGraphFromAutomationTemplate(template);

      setNodes(templateGraph.nodes);
      setEdges(templateGraph.edges);
      setNodeContextMenu(null);
      setNodeOptionsPopoverPosition(null);
      setNodeOutputPopover(null);
      setEdgeFilterPopover(null);
      setAutoConnectPreview(null);
      setFocusedNodeId(null);
      setIsNodeDragActive(false);
      setIsRunningAutomation(false);
      setIntegrationRuntimeByNodeId({});
      setCodeAiGeneratingByNodeId({});
      setMappingExpressionByNodeId({});
      setMappingAssignmentsByNodeId({});
      setNodeOutputByNodeId({});
      setNodeOutputIndicatorByNodeId({});
      setMdrAuditEvents([]);
      setMdrRunInstanceById({});
      setMappingModal(null);
      setExternalDataSources([]);
      setSelectedExternalDatasourceId(null);
      setIsExternalDatasourceModalOpen(false);
      setIsTemplatesModalOpen(false);

      window.setTimeout(() => {
        reactFlowInstance?.fitView({ duration: 260, padding: 0.2 });
      }, 80);
    },
    [reactFlowInstance, setEdges, setNodes]
  );

  const handleFitView = useCallback(() => {
    reactFlowInstance?.fitView({ duration: 200, padding: 0.18 });
  }, [reactFlowInstance]);

  const handleZoomIn = useCallback(() => {
    reactFlowInstance?.zoomIn({ duration: 140 });
  }, [reactFlowInstance]);

  const handleZoomOut = useCallback(() => {
    reactFlowInstance?.zoomOut({ duration: 140 });
  }, [reactFlowInstance]);

  const canConfirmExternalDatasourceMapping = Boolean(
    mappingModal && mappingModal.datasourceName.trim() && mappingModal.mappings.length > 0
  );

  if (!isDesktop) {
    return (
      <main className="mobile-guard-screen" role="status" aria-live="polite">
        <div>
          <h1>Desktop required</h1>
          <p>This prototype supports editing on desktop screens (1024px and above).</p>
        </div>
      </main>
    );
  }

  return (
    <main className="editor-shell">
      <TopToolbar
        nodeCount={nodes.length}
        edgeCount={edges.length}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitView={handleFitView}
        onClearCanvas={handleClearCanvas}
        onDeleteSelection={handleDeleteSelection}
        onOpenExternalDatasourceMenu={() => setIsExternalDatasourceModalOpen(true)}
        onOpenMdr={() => setIsMdrFormsModalOpen(true)}
        onOpenTemplates={() => setIsTemplatesModalOpen(true)}
        canDeleteSelection={selectedNodeIds.size > 0 || selectedEdgeIds.size > 0}
      />
      <section className="editor-content">
        <NodePalette />
        <div className="canvas-column">
          <AutomationCanvas
            nodes={renderedNodes}
            edges={renderedEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={handleConnect}
            onDropTemplateToCanvas={handleDropTemplateToCanvas}
            onInit={setReactFlowInstance}
            onNodeClick={handleNodeClick}
            onNodeContextMenu={handleNodeContextMenu}
            onNodeDrag={handleNodeDrag}
            onNodeDragStop={handleNodeDragStop}
            onCanvasClick={handleCanvasClick}
          />
          <div className="canvas-runbar">
            <div className="automation-trigger-config">
              <div className="automation-trigger-head">
                <label className="automation-trigger-label" htmlFor="automation-trigger-type">
                  Automation Trigger
                </label>
                <label className="automation-trigger-switch">
                  <input
                    type="checkbox"
                    checked={automationTriggerEnabled}
                    onChange={(event) => setAutomationTriggerEnabled(event.target.checked)}
                  />
                  Active
                </label>
              </div>

              <select
                id="automation-trigger-type"
                className="automation-trigger-select"
                value={automationTriggerType}
                onChange={(event) =>
                  setAutomationTriggerType(event.target.value as AutomationTriggerType)
                }
              >
                <option value="manual">Manual (only run button)</option>
                <option value="scheduled">Scheduled time</option>
                <option value="data_arrival">When data arrives</option>
                <option value="webhook">Webhook call</option>
              </select>

              {automationTriggerType === "scheduled" ? (
                <div className="automation-trigger-grid">
                  <select
                    className="automation-trigger-input"
                    value={automationScheduleFrequency}
                    onChange={(event) =>
                      setAutomationScheduleFrequency(
                        event.target.value as AutomationScheduleFrequency
                      )
                    }
                  >
                    <option value="daily">Daily</option>
                    <option value="weekdays">Weekdays</option>
                    <option value="hourly">Hourly</option>
                  </select>
                  <input
                    className="automation-trigger-input"
                    type="time"
                    value={automationScheduleTime}
                    onChange={(event) => setAutomationScheduleTime(event.target.value)}
                  />
                  <input
                    className="automation-trigger-input"
                    type="text"
                    placeholder="Timezone"
                    value={automationScheduleTimezone}
                    onChange={(event) => setAutomationScheduleTimezone(event.target.value)}
                  />
                </div>
              ) : null}

              {automationTriggerType === "data_arrival" ? (
                <div className="automation-trigger-grid">
                  <select
                    className="automation-trigger-input"
                    value={automationDataSourceType}
                    onChange={(event) =>
                      setAutomationDataSourceType(
                        event.target.value as "any_upstream" | "integration_endpoint" | "crm_read"
                      )
                    }
                  >
                    <option value="any_upstream">Any upstream node output</option>
                    <option value="integration_endpoint">Integration endpoint output</option>
                    <option value="crm_read">Docyrus API read output</option>
                  </select>
                  <input
                    className="automation-trigger-input"
                    type="number"
                    min={0}
                    max={600}
                    value={automationDataDebounceSeconds}
                    onChange={(event) =>
                      setAutomationDataDebounceSeconds(
                        Math.max(0, Math.min(600, Number(event.target.value) || 0))
                      )
                    }
                  />
                </div>
              ) : null}

              {automationTriggerType === "webhook" ? (
                <div className="automation-trigger-grid">
                  <select
                    className="automation-trigger-input"
                    value={automationWebhookMethod}
                    onChange={(event) =>
                      setAutomationWebhookMethod(event.target.value as "POST" | "PUT")
                    }
                  >
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                  </select>
                  <input
                    className="automation-trigger-input"
                    type="text"
                    placeholder="/automation/incoming"
                    value={automationWebhookPath}
                    onChange={(event) => setAutomationWebhookPath(event.target.value)}
                  />
                </div>
              ) : null}

              <p className="automation-trigger-summary">
                {triggerTypeLabel(automationTriggerType)}: {triggerSummaryText}
                {!automationTriggerEnabled ? " (paused)" : ""}
              </p>
            </div>

            <button
              type="button"
              className="run-automation-button is-compact"
              onClick={() => void handleRunAutomation()}
              disabled={isRunningAutomation || nodes.length === 0 || !isTriggerConfigValid}
            >
              <span className="run-icon" aria-hidden="true" />
              {runAutomationButtonLabel}
            </button>
          </div>
        </div>
        <InspectorPanel
          selectedNodes={selectedNodes}
          selectedEdges={selectedEdges}
          mdrAuditEvents={mdrAuditEvents}
          mdrRunInstances={mdrRunInstances}
        />
      </section>

      {selectedConfigNode && nodeOptionsPopoverPosition && !isNodeDragActive ? (
        <NodeOptionsPopover
          node={selectedConfigNode}
          position={nodeOptionsPopoverPosition}
          integrationOptions={integrationOptions}
          integrationEndpoints={
            selectedConfigNode.data.kind === "integration" ? integrationEndpoints : []
          }
          integrationPreview={
            selectedConfigNode.data.kind === "integration"
              ? selectedIntegrationRuntime.preview
              : null
          }
          connectedExternalDatasourceName={
            selectedConfigNode.data.kind === "integration"
              ? selectedIntegrationConnectedDatasourceName
              : null
          }
          isIntegrationLoggedIn={
            selectedConfigNode.data.kind === "integration"
              ? selectedIntegrationRuntime.isLoggedIn
              : false
          }
          isIntegrationLoginPending={
            selectedConfigNode.data.kind === "integration"
              ? selectedIntegrationRuntime.isLoginPending
              : false
          }
          selectedIntegrationEndpointId={
            selectedConfigNode.data.kind === "integration"
              ? selectedIntegrationRuntime.endpointId
              : undefined
          }
          isIntegrationEndpointRunning={
            selectedConfigNode.data.kind === "integration"
              ? selectedIntegrationRuntime.isEndpointRunning
              : false
          }
          tenantOptions={tenantOptions}
          crmAppOptions={crmAppOptions}
          crmDataSourceOptions={crmDataSourceOptions}
          crmFieldOptions={crmFieldOptions}
          crmResourceType={selectedCrmResourceType}
          crmOperation={selectedCrmOperation}
          crmTemplateOptions={crmTemplateOptions}
          crmTemplateVariables={crmTemplateVariables}
          mdrFormOptions={mdrFormOptions}
          mdrFormStepOptions={mdrFormStepOptions}
          mdrRoleOptions={mdrRoleOptions}
          mdrApproverOptions={mdrApproverOptions}
          isSelectedCrmDatasourceExternal={Boolean(selectedCrmExternalDatasource)}
          crmExternalLoading={
            crmExternalLiveState.isLoading &&
            crmExternalLiveState.dataSourceId === selectedCrmExternalDatasource?.id
          }
          crmExternalRows={
            crmExternalLiveState.dataSourceId === selectedCrmExternalDatasource?.id
              ? crmExternalLiveState.rows
              : selectedCrmExternalDatasource?.rows ?? []
          }
          isCodeAiGenerating={Boolean(
            selectedConfigNode.data.kind === "code" && codeAiGeneratingByNodeId[selectedConfigNode.id]
          )}
          onChangeCodePrompt={handleChangeCodePrompt}
          onGenerateCodeWithAi={(nodeId, prompt) => void handleGenerateCodeWithAi(nodeId, prompt)}
          onChangeCodeScript={handleChangeCodeScript}
          onChangeAiModel={handleChangeAiModel}
          onChangeAiSystemPrompt={handleChangeAiSystemPrompt}
          onChangeAiOutputSchema={handleChangeAiOutputSchema}
          onChangeAiTemperature={handleChangeAiTemperature}
          onChangeWaitMode={handleChangeWaitMode}
          onChangeWaitDurationValue={handleChangeWaitDurationValue}
          onChangeWaitDurationUnit={handleChangeWaitDurationUnit}
          onChangeWaitConditionOperator={handleChangeWaitConditionOperator}
          onChangeWaitExpectedValue={handleChangeWaitExpectedValue}
          onChangeWaitEventName={handleChangeWaitEventName}
          onChangeWaitEventTimeoutSeconds={handleChangeWaitEventTimeoutSeconds}
          onChangeMdrFormSelection={handleChangeMdrFormSelection}
          onChangeMdrFormStep={handleChangeMdrFormStep}
          onChangeMdrApprovalForm={handleChangeMdrApprovalForm}
          onChangeMdrApprovalMode={handleChangeMdrApprovalMode}
          onChangeMdrApprovalAssigneeMode={handleChangeMdrApprovalAssigneeMode}
          onChangeMdrApprovalRoles={handleChangeMdrApprovalRoles}
          onChangeMdrApprovalUsers={handleChangeMdrApprovalUsers}
          onChangeMdrApprovalMinApprovals={handleChangeMdrApprovalMinApprovals}
          onChangeMdrApprovalSlaMinutes={handleChangeMdrApprovalSlaMinutes}
          onChangeMdrApprovalTimeoutAction={handleChangeMdrApprovalTimeoutAction}
          onChangeMdrNotificationChannels={handleChangeMdrNotificationChannels}
          onChangeNodeErrorPolicy={handleChangeNodeErrorPolicy}
          onChangeNodeMaxRetries={handleChangeNodeMaxRetries}
          onChangeNodeRetryDelay={handleChangeNodeRetryDelay}
          onChangeNodeFallbackOutput={handleChangeNodeFallbackOutput}
          upstreamNodeSources={upstreamNodeSources}
          nodeInputFields={selectedNodeInputFields}
          mappingAssignments={selectedNodeMappingAssignments}
          onAssignMappingField={(fieldKey, token) =>
            handleAssignMappingField(selectedConfigNode.id, fieldKey, token)
          }
          onClearMappingField={(fieldKey) =>
            handleClearMappingField(selectedConfigNode.id, fieldKey)
          }
          onSelectIntegration={handleSelectIntegration}
          onLoginIntegration={(nodeId) => void handleLoginIntegration(nodeId)}
          onRunIntegrationEndpoint={(nodeId, endpointId) =>
            void handleRunIntegrationEndpoint(nodeId, endpointId)
          }
          onOpenExternalDatasourceMapping={handleOpenExternalDatasourceMapping}
          onOpenExternalDatasourceMenu={() => setIsExternalDatasourceModalOpen(true)}
          onSetCrmResourceType={handleSetCrmResourceType}
          onSetCrmOperation={handleSetCrmOperation}
          onSelectCrmTenant={handleSelectCrmTenant}
          onSelectCrmApp={handleSelectCrmApp}
          onSelectCrmDataSource={handleSelectCrmDataSource}
          onSelectCrmTemplate={handleSelectCrmTemplate}
        />
      ) : null}

      {nodeContextMenu ? (
        <div
          className="node-context-menu"
          role="menu"
          style={{ top: nodeContextMenu.y, left: nodeContextMenu.x }}
          onClick={(event) => event.stopPropagation()}
        >
          <p className="node-context-menu-title">{contextMenuNode?.data.title ?? "Node"}</p>
          <button
            type="button"
            className="node-context-menu-run"
            onClick={() => void handleRunSingleNode(nodeContextMenu.nodeId)}
            disabled={isRunningAutomation}
          >
            <span className="run-icon" aria-hidden="true" />
            Run
          </button>
        </div>
      ) : null}

      {nodeOutputPopover ? (
        <div
          className="node-output-popover"
          style={{ top: nodeOutputPopover.y, left: nodeOutputPopover.x }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="node-output-popover-header">
            <h4>{outputPopoverNode?.data.title ?? "Node"} output</h4>
            <button type="button" onClick={() => setNodeOutputPopover(null)}>
              Kapat
            </button>
          </div>
          <p className="node-output-popover-subtitle">
            Salt-okunur JSON cikti. Mapping icin kullanilmaz.
          </p>
          <pre className="node-output-json">{outputPopoverJson}</pre>
        </div>
      ) : null}

      {edgeFilterPopover && edgeFilterPopoverEdge ? (
        <div
          className="edge-filter-popover"
          style={{ top: edgeFilterPopover.y, left: edgeFilterPopover.x }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="edge-filter-popover-header">
            <h4>Connection Filter</h4>
            <button type="button" onClick={() => setEdgeFilterPopover(null)}>
              Kapat
            </button>
          </div>
          <p className="edge-filter-subtitle">
            {(edgeFilterSourceNode?.data.title ?? edgeFilterPopoverEdge.source) +
              " -> " +
              (edgeFilterTargetNode?.data.title ?? edgeFilterPopoverEdge.target)}
          </p>

          <label className="edge-filter-toggle">
            <input
              type="checkbox"
              checked={edgeFilterPopoverConfig.isEnabled}
              onChange={(event) =>
                handleEdgeFilterEnabledChange(
                  edgeFilterPopoverEdge.id,
                  event.target.checked
                )
              }
            />
            Filtreyi aktif et
          </label>

          <label className="edge-filter-label" htmlFor={`edge_filter_path_${edgeFilterPopoverEdge.id}`}>
            Source Path
          </label>
          <input
            id={`edge_filter_path_${edgeFilterPopoverEdge.id}`}
            className="edge-filter-input"
            placeholder="ornek: customer.status"
            value={edgeFilterPopoverConfig.sourcePath}
            onChange={(event) =>
              handleEdgeFilterSourcePathChange(
                edgeFilterPopoverEdge.id,
                event.target.value
              )
            }
          />

          <label className="edge-filter-label" htmlFor={`edge_filter_operator_${edgeFilterPopoverEdge.id}`}>
            Operator
          </label>
          <select
            id={`edge_filter_operator_${edgeFilterPopoverEdge.id}`}
            className="edge-filter-select"
            value={edgeFilterPopoverConfig.operator}
            onChange={(event) =>
              handleEdgeFilterOperatorChange(
                edgeFilterPopoverEdge.id,
                event.target.value as EdgeFilterOperator
              )
            }
          >
            <option value="equals">equals</option>
            <option value="not_equals">not equals</option>
            <option value="contains">contains</option>
            <option value="starts_with">starts with</option>
            <option value="ends_with">ends with</option>
            <option value="gt">greater than</option>
            <option value="lt">less than</option>
            <option value="exists">exists</option>
          </select>

          <label className="edge-filter-label" htmlFor={`edge_filter_value_${edgeFilterPopoverEdge.id}`}>
            Value
          </label>
          <input
            id={`edge_filter_value_${edgeFilterPopoverEdge.id}`}
            className="edge-filter-input"
            placeholder={edgeFilterPopoverConfig.operator === "exists" ? "operator exists value kullanmaz" : "value"}
            value={edgeFilterPopoverConfig.value}
            disabled={edgeFilterPopoverConfig.operator === "exists"}
            onChange={(event) =>
              handleEdgeFilterValueChange(
                edgeFilterPopoverEdge.id,
                event.target.value
              )
            }
          />

          <label className="edge-filter-label" htmlFor={`edge_filter_priority_${edgeFilterPopoverEdge.id}`}>
            Branch Priority
          </label>
          <input
            id={`edge_filter_priority_${edgeFilterPopoverEdge.id}`}
            className="edge-filter-input"
            type="number"
            min={1}
            max={99}
            step={1}
            value={edgeFilterPopoverConfig.priority}
            onChange={(event) =>
              handleEdgeFilterPriorityChange(
                edgeFilterPopoverEdge.id,
                Number(event.target.value)
              )
            }
          />

          <div className="edge-filter-actions">
            <button
              type="button"
              onClick={() => handleEdgeFilterReset(edgeFilterPopoverEdge.id)}
            >
              Reset
            </button>
          </div>
        </div>
      ) : null}

      {mappingModal ? (
        <div className="overlay-backdrop" onClick={() => setMappingModal(null)}>
          <div className="overlay-card mapping-modal" onClick={(event) => event.stopPropagation()}>
            <h2>External Datasource Field Mapping</h2>
            <p>
              {mappingModal.integrationLabel} / {mappingModal.endpointLabel}
            </p>

            <label className="mapping-label" htmlFor="external-datasource-name">
              Datasource name
            </label>
            <input
              id="external-datasource-name"
              className="mapping-input"
              value={mappingModal.datasourceName}
              onChange={(event) =>
                setMappingModal((currentModal) =>
                  currentModal
                    ? {
                        ...currentModal,
                        datasourceName: event.target.value
                      }
                    : null
                )
              }
            />

            <div className="mapping-grid">
              {mappingModal.mappings.length > 0 ? (
                mappingModal.mappings.map((mapping, index) => (
                  <div className="mapping-row" key={`${mapping.sourceField}_${index}`}>
                    <span className="mapping-source">
                      {mapping.sourceField} ({mapping.sourceType})
                    </span>
                    <span className="mapping-arrow">{"->"}</span>
                    <input
                      className="mapping-input"
                      value={mapping.targetColumn}
                      onChange={(event) => handleMappingModalChange(index, event.target.value)}
                    />
                    <button
                      type="button"
                      className="mapping-remove-button"
                      onClick={() => handleRemoveMappingModalRow(index)}
                    >
                      Kaldir
                    </button>
                  </div>
                ))
              ) : (
                <p className="mapping-empty-state">
                  External datasource icin secili alan kalmadi. Devam etmek icin en az bir alan olmali.
                </p>
              )}
            </div>

            <div className="overlay-actions">
              <button type="button" onClick={() => setMappingModal(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="is-primary"
                onClick={handleConfirmExternalDatasourceMapping}
                disabled={!canConfirmExternalDatasourceMapping}
              >
                Confirm & Create Datasource
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isExternalDatasourceModalOpen ? (
        <div className="overlay-backdrop" onClick={() => setIsExternalDatasourceModalOpen(false)}>
          <div className="overlay-card external-datasource-modal" onClick={(event) => event.stopPropagation()}>
            <h2>External Datasource</h2>
            <p>Connected external datasources for this automation demo.</p>

            <div className="external-datasource-list">
              {externalDataSources.length > 0 ? (
                externalDataSources.map((dataSource) => (
                  <button
                    type="button"
                    className={`external-datasource-item ${
                      selectedExternalDatasourcePreview?.id === dataSource.id ? "is-active" : ""
                    }`}
                    key={dataSource.id}
                    onClick={() => setSelectedExternalDatasourceId(dataSource.id)}
                  >
                    <strong>{dataSource.name}</strong>
                    <span>
                      {dataSource.integrationLabel} / {dataSource.endpointLabel}
                    </span>
                    <span>
                      Columns: {dataSource.mappings.length} - Last Sync:{" "}
                      {new Date(dataSource.lastSyncedAt).toLocaleTimeString()}
                    </span>
                  </button>
                ))
              ) : (
                <p className="inspector-empty-result">
                  No external datasource connected yet. Run an integration endpoint and bind it.
                </p>
              )}
            </div>

            {selectedExternalDatasourcePreview ? (
              <section className="external-datasource-preview">
                <h3>{selectedExternalDatasourcePreview.name} Preview</h3>
                <p>
                  Ordered columns from mapping. Showing {Math.min(selectedExternalDatasourcePreview.rows.length, 8)} /{" "}
                  {selectedExternalDatasourcePreview.rows.length} rows.
                </p>

                {selectedExternalDatasourcePreview.mappings.length > 0 &&
                selectedExternalDatasourcePreview.rows.length > 0 ? (
                  <div className="integration-preview-table-wrap">
                    <table className="integration-preview-table">
                      <thead>
                        <tr>
                          {selectedExternalDatasourcePreview.mappings.map((mapping) => (
                            <th key={mapping.targetColumn}>{mapping.targetColumn}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {selectedExternalDatasourcePreview.rows.slice(0, 8).map((row, rowIndex) => (
                          <tr key={`${selectedExternalDatasourcePreview.id}_preview_${rowIndex}`}>
                            {selectedExternalDatasourcePreview.mappings.map((mapping) => (
                              <td key={`${rowIndex}_${mapping.targetColumn}`}>
                                {String(row[mapping.targetColumn] ?? "")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="inspector-empty-result">No rows available for preview yet.</p>
                )}
              </section>
            ) : null}

            <div className="overlay-actions">
              <button type="button" onClick={() => setIsExternalDatasourceModalOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <TemplatesModal
        isOpen={isTemplatesModalOpen}
        templates={automationTemplates}
        onClose={() => setIsTemplatesModalOpen(false)}
        onApplyTemplate={handleApplyAutomationTemplate}
      />

      <MdrFormsModal
        isOpen={isMdrFormsModalOpen}
        onClose={() => {
          refreshMdrFormOptions();
          setIsMdrFormsModalOpen(false);
        }}
        onRequestFlowCreation={(formId) => {
          handleCreateFlowFromMdrForm(formId);
          refreshMdrFormOptions();
          setIsMdrFormsModalOpen(false);
        }}
      />
    </main>
  );
}

export default function AutomationEditorPage() {
  return (
    <ReactFlowProvider>
      <AutomationEditorScreen />
    </ReactFlowProvider>
  );
}
