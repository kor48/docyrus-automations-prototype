import { useEffect, useMemo, useState, type DragEvent } from "react";
import {
  defaultTenantId,
  getAppsByTenantId,
  getDataSourcesByTenantAndApp,
  getTenantDataSourceFields,
  tenantOptions
} from "../model/tenantDataSources";
import { integrationOptions } from "../model/integrationOptions";
import {
  getIntegrationEndpointOptions,
  runIntegrationEndpointMock
} from "../model/integrationCatalog";
import type { TenantDataSourceFieldOption } from "../model/types";

type MdrFormStatus = "draft";
type MdrFieldType =
  | "text"
  | "number"
  | "select"
  | "date"
  | "boolean"
  | "dropdown"
  | "mini_table";
type MdrFieldSourceKind = "manual" | "crm_field" | "integration_field";
type MdrFieldMode = "static" | "external";
type MdrRuleTrigger = "onLoad" | "onChange" | "onSubmit";
type MdrRuleOperator = "=" | "!=" | ">" | "<" | "contains" | "isEmpty" | "isNotEmpty";
type MdrRuleActionType = "show" | "hide" | "setRequired" | "setReadonly" | "setValue";
type RoleId = "admin" | "ops" | "sales" | "viewer";
type PermissionKey = "view" | "edit";

interface MdrRoleOption {
  id: RoleId;
  name: string;
}

interface MdrFieldTypeOption {
  value: MdrFieldType;
  label: string;
  mode: MdrFieldMode;
}

interface MdrFormField {
  id: string;
  key: string;
  label: string;
  type: MdrFieldType;
  required: boolean;
  sourceKind: MdrFieldSourceKind;
  sourceConfig: {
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
  };
}

interface MdrRuleCondition {
  fieldId: string;
  op: MdrRuleOperator;
  value: string;
}

interface MdrRuleAction {
  type: MdrRuleActionType;
  targetFieldId: string;
  value: string | boolean;
}

interface MdrLogicRule {
  id: string;
  enabled: boolean;
  trigger: MdrRuleTrigger;
  triggerFieldId: string;
  condition: MdrRuleCondition;
  action: MdrRuleAction;
}

type MdrRulesByField = Record<string, MdrLogicRule[]>;

interface MdrPermissionValue {
  enabled: boolean;
  condition: MdrRuleCondition | null;
}

interface MdrPermissionCell {
  view: MdrPermissionValue;
  edit: MdrPermissionValue;
}

type MdrPermissionMatrix = Record<RoleId, Record<string, MdrPermissionCell>>;

interface MdrFormRecord {
  id: string;
  name: string;
  slug: string;
  status: MdrFormStatus;
  createdAt: string;
  updatedAt: string;
  fields: MdrFormField[];
  rulesByField: MdrRulesByField;
  permissions: MdrPermissionMatrix;
}

interface PermissionDraft {
  mode: "always" | "conditional" | "never";
  condition: MdrRuleCondition;
}

interface PermissionContext {
  roleId: RoleId;
  fieldId: string;
  key: PermissionKey;
}

interface MdrFormsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRequestFlowCreation?: (formId: string) => void;
}

const STORAGE_KEY = "mdr_forms_v2";
const FIELD_TYPES: MdrFieldTypeOption[] = [
  { value: "text", label: "Text", mode: "static" },
  { value: "number", label: "Number", mode: "static" },
  { value: "select", label: "Select", mode: "static" },
  { value: "date", label: "Date", mode: "static" },
  { value: "boolean", label: "Boolean", mode: "static" },
  { value: "dropdown", label: "Dropdown (External)", mode: "external" },
  { value: "mini_table", label: "Mini Table (External)", mode: "external" }
];
const STATIC_FIELD_TYPES = FIELD_TYPES.filter((fieldTypeOption) => fieldTypeOption.mode === "static");
const EXTERNAL_FIELD_TYPES = FIELD_TYPES.filter(
  (fieldTypeOption) => fieldTypeOption.mode === "external"
);
const FIELD_TYPE_DRAG_TYPE = "application/x-mdr-field-type";
const CANVAS_FIELD_DRAG_TYPE = "application/x-mdr-canvas-field";
const TRIGGERS: Array<{ value: MdrRuleTrigger; label: string }> = [
  { value: "onLoad", label: "On load" },
  { value: "onChange", label: "On change" },
  { value: "onSubmit", label: "On submit" }
];
const OPERATORS: Array<{ value: MdrRuleOperator; label: string }> = [
  { value: "=", label: "=" },
  { value: "!=", label: "!=" },
  { value: ">", label: ">" },
  { value: "<", label: "<" },
  { value: "contains", label: "contains" },
  { value: "isEmpty", label: "is empty" },
  { value: "isNotEmpty", label: "is not empty" }
];
const ACTIONS: Array<{ value: MdrRuleActionType; label: string }> = [
  { value: "show", label: "Show" },
  { value: "hide", label: "Hide" },
  { value: "setRequired", label: "Required" },
  { value: "setReadonly", label: "Read-only" },
  { value: "setValue", label: "Set value" }
];
const ROLES: MdrRoleOption[] = [
  { id: "admin", name: "Admin" },
  { id: "ops", name: "Ops" },
  { id: "sales", name: "Sales" },
  { id: "viewer", name: "Viewer" }
];

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function isMdrFieldType(value: string): value is MdrFieldType {
  return FIELD_TYPES.some((fieldTypeOption) => fieldTypeOption.value === value);
}

function isExternalFieldType(fieldType: string): boolean {
  return fieldType === "dropdown" || fieldType === "mini_table";
}

function getFieldTypeOption(fieldType: string): MdrFieldTypeOption | null {
  return FIELD_TYPES.find((fieldTypeOption) => fieldTypeOption.value === fieldType) ?? null;
}

function getFieldTypeLabel(fieldType: string): string {
  return getFieldTypeOption(fieldType)?.label ?? fieldType;
}

function toSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function toFieldKey(value: string) {
  return toSlug(value).replace(/-/g, "_");
}

function opNeedsValue(operator: MdrRuleOperator) {
  return operator !== "isEmpty" && operator !== "isNotEmpty";
}

function nowIso() {
  return new Date().toISOString();
}

function toDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

function createDefaultCondition(fieldId: string): MdrRuleCondition {
  return {
    fieldId,
    op: "=",
    value: ""
  };
}

function toMdrFieldType(value: unknown): MdrFieldType {
  if (
    value === "text" ||
    value === "number" ||
    value === "select" ||
    value === "date" ||
    value === "boolean" ||
    value === "dropdown" ||
    value === "mini_table"
  ) {
    return value;
  }

  return "text";
}

function toMdrFieldSourceKind(value: unknown): MdrFieldSourceKind {
  if (value === "crm_field" || value === "integration_field") {
    return value;
  }

  return "manual";
}

function normalizeFieldSourceConfig(
  value: unknown
): MdrFormField["sourceConfig"] {
  if (!value || typeof value !== "object") {
    return {};
  }

  const raw = value as Record<string, unknown>;
  const staticOptions = Array.isArray(raw.staticOptions)
    ? raw.staticOptions.filter((option): option is string => typeof option === "string")
    : [];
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

function ensureUniqueFieldKey(baseKey: string, fields: MdrFormField[]): string {
  const normalizedBase = toFieldKey(baseKey || "field");
  const existingKeys = new Set(fields.map((field) => field.key));
  if (!existingKeys.has(normalizedBase)) {
    return normalizedBase;
  }

  let index = 2;
  let nextKey = `${normalizedBase}_${index}`;
  while (existingKeys.has(nextKey)) {
    index += 1;
    nextKey = `${normalizedBase}_${index}`;
  }
  return nextKey;
}

function normalizeFormField(rawField: unknown, index: number): MdrFormField {
  const fieldObject =
    rawField && typeof rawField === "object" ? (rawField as Record<string, unknown>) : {};
  const normalizedLabel =
    typeof fieldObject.label === "string" && fieldObject.label.trim().length > 0
      ? fieldObject.label
      : `Field ${index + 1}`;
  const normalizedType = toMdrFieldType(fieldObject.type);
  const parsedSourceConfig = normalizeFieldSourceConfig(fieldObject.sourceConfig);
  const requestedSourceKind = toMdrFieldSourceKind(fieldObject.sourceKind);
  const normalizedSourceKind: MdrFieldSourceKind = isExternalFieldType(normalizedType)
    ? requestedSourceKind === "manual"
      ? "crm_field"
      : requestedSourceKind
    : "manual";
  const normalizedSourceConfig: MdrFormField["sourceConfig"] = isExternalFieldType(normalizedType)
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
      };

  return {
    id:
      typeof fieldObject.id === "string" && fieldObject.id.trim().length > 0
        ? fieldObject.id
        : `f_${uid()}`,
    key:
      typeof fieldObject.key === "string" && fieldObject.key.trim().length > 0
        ? toFieldKey(fieldObject.key)
        : toFieldKey(normalizedLabel),
    label: normalizedLabel,
    type: normalizedType,
    required: Boolean(fieldObject.required),
    sourceKind: normalizedSourceKind,
    sourceConfig: normalizedSourceConfig
  };
}

function createDefaultRule(targetFieldId: string, fields: MdrFormField[]): MdrLogicRule {
  const firstFieldId = fields[0]?.id ?? targetFieldId;
  return {
    id: `r_${uid()}`,
    enabled: true,
    trigger: "onChange",
    triggerFieldId: firstFieldId,
    condition: createDefaultCondition(firstFieldId),
    action: {
      type: "hide",
      targetFieldId,
      value: ""
    }
  };
}

function defaultPermissionCell(roleId: RoleId): MdrPermissionCell {
  return {
    view: {
      enabled: true,
      condition: null
    },
    edit: {
      enabled: roleId === "admin",
      condition: null
    }
  };
}

function createEmptyPermissionMatrix() {
  return {
    admin: {},
    ops: {},
    sales: {},
    viewer: {}
  } satisfies MdrPermissionMatrix;
}

function createDefaultFormRecord(name = "Untitled MDR Form"): MdrFormRecord {
  const now = nowIso();
  const fields: MdrFormField[] = [
    {
      id: "f_status",
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      sourceKind: "manual",
      sourceConfig: {
        manualDefaultValue: "Draft",
        staticOptions: ["Draft", "Approved", "Rejected"]
      }
    },
    {
      id: "f_name",
      key: "customer_name",
      label: "Customer Name",
      type: "text",
      required: true,
      sourceKind: "manual",
      sourceConfig: {
        manualDefaultValue: ""
      }
    },
    {
      id: "f_amount",
      key: "amount",
      label: "Amount",
      type: "number",
      required: false,
      sourceKind: "manual",
      sourceConfig: {
        manualDefaultValue: "0"
      }
    },
    {
      id: "f_reason",
      key: "discount_reason",
      label: "Discount Reason",
      type: "text",
      required: false,
      sourceKind: "manual",
      sourceConfig: {
        manualDefaultValue: ""
      }
    },
    {
      id: "f_isvip",
      key: "vip",
      label: "VIP",
      type: "boolean",
      required: false,
      sourceKind: "manual",
      sourceConfig: {
        manualDefaultValue: "false"
      }
    }
  ];

  return {
    id: `mdr_form_${uid()}`,
    name,
    slug: toSlug(name || "untitled-mdr-form"),
    status: "draft",
    createdAt: now,
    updatedAt: now,
    fields,
    rulesByField: {
      f_reason: [
        {
          id: "r_default_1",
          enabled: true,
          trigger: "onChange",
          triggerFieldId: "f_status",
          condition: {
            fieldId: "f_status",
            op: "=",
            value: "Approved"
          },
          action: {
            type: "hide",
            targetFieldId: "f_reason",
            value: ""
          }
        }
      ]
    },
    permissions: createEmptyPermissionMatrix()
  };
}

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function normalizeFormRecord(rawForm: unknown): MdrFormRecord | null {
  if (!rawForm || typeof rawForm !== "object") {
    return null;
  }

  const formObject = rawForm as Record<string, unknown>;
  const id =
    typeof formObject.id === "string" && formObject.id.trim().length > 0
      ? formObject.id
      : `mdr_form_${uid()}`;
  const name =
    typeof formObject.name === "string" && formObject.name.trim().length > 0
      ? formObject.name
      : "Untitled MDR Form";
  const createdAt =
    typeof formObject.createdAt === "string" ? formObject.createdAt : nowIso();
  const updatedAt =
    typeof formObject.updatedAt === "string" ? formObject.updatedAt : createdAt;
  const status: MdrFormStatus = "draft";
  const fieldsRaw = Array.isArray(formObject.fields) ? formObject.fields : [];
  const normalizedFields = fieldsRaw.map((field, index) => normalizeFormField(field, index));

  const uniqueFieldKeys = new Set<string>();
  const nextFieldsForKeyCalculation: MdrFormField[] = [];
  const normalizedFieldsWithUniqueKeys = normalizedFields.map((field) => {
    const nextField = { ...field };
    if (uniqueFieldKeys.has(nextField.key)) {
      nextField.key = ensureUniqueFieldKey(nextField.key, nextFieldsForKeyCalculation);
    }
    uniqueFieldKeys.add(nextField.key);
    nextFieldsForKeyCalculation.push(nextField);
    return nextField;
  });

  const rulesByField =
    formObject.rulesByField && typeof formObject.rulesByField === "object"
      ? (formObject.rulesByField as MdrRulesByField)
      : {};
  const permissions =
    formObject.permissions && typeof formObject.permissions === "object"
      ? (formObject.permissions as MdrPermissionMatrix)
      : createEmptyPermissionMatrix();

  return {
    id,
    name,
    slug: toSlug(typeof formObject.slug === "string" ? formObject.slug : name),
    status,
    createdAt,
    updatedAt,
    fields: normalizedFieldsWithUniqueKeys,
    rulesByField,
    permissions
  };
}

function loadForms(): MdrFormRecord[] {
  if (!canUseStorage()) {
    return [];
  }

  try {
    const rawValue = window.localStorage.getItem(STORAGE_KEY);
    if (!rawValue) {
      return [];
    }
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((form) => normalizeFormRecord(form))
      .filter((form): form is MdrFormRecord => Boolean(form));
  } catch {
    return [];
  }
}

function saveForms(forms: MdrFormRecord[]) {
  if (!canUseStorage()) {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(forms));
  } catch {
    // ignore write errors in prototype mode
  }
}

function upsertForm(forms: MdrFormRecord[], form: MdrFormRecord): MdrFormRecord[] {
  const index = forms.findIndex((item) => item.id === form.id);
  if (index < 0) {
    return [form, ...forms];
  }

  const next = [...forms];
  next[index] = form;
  return next;
}

function summarizeCondition(condition: MdrRuleCondition, fieldsById: Map<string, MdrFormField>) {
  const fieldName = fieldsById.get(condition.fieldId)?.label ?? "(field)";
  if (condition.op === "isEmpty") {
    return `${fieldName} is empty`;
  }
  if (condition.op === "isNotEmpty") {
    return `${fieldName} is not empty`;
  }

  return `${fieldName} ${condition.op} ${condition.value}`;
}

function summarizeRule(rule: MdrLogicRule, fieldsById: Map<string, MdrFormField>) {
  const triggerLabel = TRIGGERS.find((item) => item.value === rule.trigger)?.label ?? rule.trigger;
  const actionLabel = ACTIONS.find((item) => item.value === rule.action.type)?.label ?? rule.action.type;
  const targetField = fieldsById.get(rule.action.targetFieldId)?.label ?? "(field)";
  const conditionText = summarizeCondition(rule.condition, fieldsById);

  if (rule.action.type === "setValue") {
    return `${triggerLabel} -> IF ${conditionText} THEN ${actionLabel} ${targetField} = ${String(
      rule.action.value
    )}`;
  }

  if (rule.action.type === "setRequired" || rule.action.type === "setReadonly") {
    return `${triggerLabel} -> IF ${conditionText} THEN ${actionLabel} ${targetField} = ${
      rule.action.value ? "true" : "false"
    }`;
  }

  return `${triggerLabel} -> IF ${conditionText} THEN ${actionLabel} ${targetField}`;
}

function evaluateCondition(
  condition: MdrRuleCondition,
  sample: Record<string, unknown>,
  fieldsById: Map<string, MdrFormField>
) {
  const fieldType = fieldsById.get(condition.fieldId)?.type ?? "text";
  let actual = sample[condition.fieldId];
  if (actual === undefined || actual === null) {
    actual = "";
  }

  if (condition.op === "isEmpty") {
    return String(actual).trim().length === 0;
  }
  if (condition.op === "isNotEmpty") {
    return String(actual).trim().length > 0;
  }

  let expected: string | number | boolean = condition.value;
  if (fieldType === "number") {
    const parsedActual = Number(actual);
    const parsedExpected = Number(condition.value);
    actual = Number.isNaN(parsedActual) ? 0 : parsedActual;
    expected = Number.isNaN(parsedExpected) ? 0 : parsedExpected;
  }
  if (fieldType === "boolean") {
    const lowered = String(condition.value).toLowerCase();
    expected = lowered === "true" || lowered === "1" || lowered === "yes";
    actual = Boolean(actual);
  }

  if (condition.op === "=") {
    return actual === expected;
  }
  if (condition.op === "!=") {
    return actual !== expected;
  }
  if (condition.op === ">") {
    return Number(actual) > Number(expected);
  }
  if (condition.op === "<") {
    return Number(actual) < Number(expected);
  }
  if (condition.op === "contains") {
    return String(actual).toLowerCase().includes(String(expected).toLowerCase());
  }

  return false;
}

function toPermissionMode(value: MdrPermissionValue): "Always" | "When" | "Never" {
  if (!value.enabled) {
    return "Never";
  }
  if (value.condition) {
    return "When";
  }
  return "Always";
}

function duplicateRule(rule: MdrLogicRule): MdrLogicRule {
  return {
    ...rule,
    id: `r_${uid()}`
  };
}

function describeFieldSource(field: MdrFormField) {
  if (!isExternalFieldType(field.type)) {
    return "Sabit";
  }

  if (field.sourceKind === "crm_field") {
    const dataSource = field.sourceConfig.crmDataSourceId
      ? getDataSourcesByTenantAndApp(
          field.sourceConfig.crmTenantId ?? defaultTenantId,
          field.sourceConfig.crmAppSlug ?? ""
        ).find((item) => item.dataSourceId === field.sourceConfig.crmDataSourceId)
      : null;
    if (field.type === "mini_table") {
      return dataSource ? `Docyrus API: ${dataSource.name} tablosu` : "Docyrus API: tablo";
    }
    const fieldLabel = field.sourceConfig.crmFieldLabel ?? field.sourceConfig.crmFieldSlug ?? "field";
    return dataSource
      ? `Docyrus API: ${dataSource.name}.${fieldLabel}`
      : `Docyrus API: ${fieldLabel}`;
  }

  if (field.sourceKind === "integration_field") {
    const integrationName =
      integrationOptions.find((option) => option.key === field.sourceConfig.integrationKey)?.label ??
      field.sourceConfig.integrationKey ??
      "Integration";
    const path =
      field.type === "mini_table"
        ? "rows"
        : field.sourceConfig.integrationPath ?? "path";
    return `INT: ${integrationName}.${path}`;
  }

  return "Kaynak secilmedi";
}

function createFieldLabel(fieldType: MdrFieldType, fields: MdrFormField[]): string {
  const baseLabel = getFieldTypeLabel(fieldType);
  const existingLabels = new Set(fields.map((field) => field.label.trim().toLowerCase()));
  if (!existingLabels.has(baseLabel.toLowerCase())) {
    return baseLabel;
  }

  let index = 2;
  let nextLabel = `${baseLabel} ${index}`;
  while (existingLabels.has(nextLabel.toLowerCase())) {
    index += 1;
    nextLabel = `${baseLabel} ${index}`;
  }
  return nextLabel;
}

function createPreviewValueByFieldType(fieldType: string, rowIndex: number, fieldSlug: string): unknown {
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

function createCrmPreviewRows(fieldOptions: TenantDataSourceFieldOption[], rowCount = 4) {
  if (fieldOptions.length === 0) {
    return [];
  }

  return Array.from({ length: rowCount }).map((_, rowIndex) => {
    const row: Record<string, unknown> = {};
    fieldOptions.slice(0, 8).forEach((fieldOption) => {
      row[fieldOption.slug] = createPreviewValueByFieldType(
        fieldOption.type,
        rowIndex,
        fieldOption.slug
      );
    });
    return row;
  });
}

function readRecordPath(record: Record<string, unknown>, path: string): unknown {
  if (!path.trim()) {
    return undefined;
  }

  return path
    .split(".")
    .map((segment) => segment.trim())
    .filter(Boolean)
    .reduce<unknown>((currentValue, segment) => {
      if (currentValue && typeof currentValue === "object" && segment in (currentValue as Record<string, unknown>)) {
        return (currentValue as Record<string, unknown>)[segment];
      }
      return undefined;
    }, record);
}

export default function MdrFormsModal({ isOpen, onClose, onRequestFlowCreation }: MdrFormsModalProps) {
  const [forms, setForms] = useState<MdrFormRecord[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "builder">("list");
  const [searchValue, setSearchValue] = useState("");
  const [draftForm, setDraftForm] = useState<MdrFormRecord | null>(null);
  const [builderTab, setBuilderTab] = useState<"layout" | "logic" | "permissions">("layout");
  const [selectedFieldId, setSelectedFieldId] = useState<string>("");
  const [ruleDrawerOpen, setRuleDrawerOpen] = useState(false);
  const [ruleDraft, setRuleDraft] = useState<MdrLogicRule | null>(null);
  const [permissionDrawerOpen, setPermissionDrawerOpen] = useState(false);
  const [permissionContext, setPermissionContext] = useState<PermissionContext | null>(null);
  const [permissionDraft, setPermissionDraft] = useState<PermissionDraft | null>(null);
  const [postSavePromptFormId, setPostSavePromptFormId] = useState<string | null>(null);
  const [layoutDragFieldId, setLayoutDragFieldId] = useState<string | null>(null);
  const [layoutDropTargetFieldId, setLayoutDropTargetFieldId] = useState<string | null>(null);
  const [simulationData, setSimulationData] = useState<Record<string, unknown>>({
    f_status: "Draft",
    f_isvip: false,
    f_amount: "5000"
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setForms(loadForms());
    setViewMode("list");
    setDraftForm(null);
    setSearchValue("");
    setRuleDrawerOpen(false);
    setPermissionDrawerOpen(false);
    setPostSavePromptFormId(null);
  }, [isOpen]);

  const fields = draftForm?.fields ?? [];
  const fieldsById = useMemo(
    () => new Map(fields.map((field) => [field.id, field])),
    [fields]
  );

  const selectedField = selectedFieldId ? fieldsById.get(selectedFieldId) ?? null : null;
  const selectedFieldRules = useMemo(() => {
    if (!draftForm || !selectedFieldId) {
      return [];
    }

    return draftForm.rulesByField[selectedFieldId] ?? [];
  }, [draftForm, selectedFieldId]);
  const selectedFieldIsExternal = selectedField ? isExternalFieldType(selectedField.type) : false;
  const selectedFieldSourceKind: MdrFieldSourceKind =
    selectedField && selectedFieldIsExternal && selectedField.sourceKind === "manual"
      ? "crm_field"
      : selectedField?.sourceKind ?? "manual";
  const selectedFieldSourceConfig = selectedField?.sourceConfig ?? {};
  const selectedFieldStaticOptions = selectedFieldSourceConfig.staticOptions ?? [];
  const crmSourceTenantId = selectedFieldSourceConfig.crmTenantId ?? defaultTenantId;
  const crmSourceAppOptions = useMemo(
    () => getAppsByTenantId(crmSourceTenantId),
    [crmSourceTenantId]
  );
  const crmSourceAppSlug =
    selectedFieldSourceConfig.crmAppSlug ?? crmSourceAppOptions[0]?.slug ?? "";
  const crmSourceDataSourceOptions = useMemo(
    () =>
      crmSourceAppSlug
        ? getDataSourcesByTenantAndApp(crmSourceTenantId, crmSourceAppSlug)
        : [],
    [crmSourceAppSlug, crmSourceTenantId]
  );
  const crmSourceDataSourceId =
    selectedFieldSourceConfig.crmDataSourceId ??
    crmSourceDataSourceOptions[0]?.dataSourceId ??
    "";
  const crmSourceFieldOptions = useMemo<TenantDataSourceFieldOption[]>(
    () => (crmSourceDataSourceId ? getTenantDataSourceFields(crmSourceDataSourceId) : []),
    [crmSourceDataSourceId]
  );
  const integrationSourceKey =
    selectedFieldSourceConfig.integrationKey ?? integrationOptions[0]?.key ?? "";
  const integrationSourceEndpointOptions = useMemo(
    () =>
      integrationSourceKey ? getIntegrationEndpointOptions(integrationSourceKey) : [],
    [integrationSourceKey]
  );
  const integrationSourceEndpointId =
    selectedFieldSourceConfig.integrationEndpointId ??
    integrationSourceEndpointOptions[0]?.id ??
    "";
  const integrationSourcePreview = useMemo(
    () =>
      integrationSourceKey && integrationSourceEndpointId
        ? runIntegrationEndpointMock(integrationSourceKey, integrationSourceEndpointId)
        : null,
    [integrationSourceEndpointId, integrationSourceKey]
  );
  const crmSourcePreviewRows = useMemo(
    () => createCrmPreviewRows(crmSourceFieldOptions, 4),
    [crmSourceFieldOptions]
  );
  const externalPreviewRows = useMemo(() => {
    if (!selectedField || !selectedFieldIsExternal) {
      return [];
    }

    if (selectedFieldSourceKind === "crm_field") {
      return crmSourcePreviewRows;
    }

    if (selectedFieldSourceKind === "integration_field") {
      return integrationSourcePreview?.rows ?? [];
    }

    return [];
  }, [
    crmSourcePreviewRows,
    integrationSourcePreview,
    selectedField,
    selectedFieldIsExternal,
    selectedFieldSourceKind
  ]);
  const externalPreviewColumns = useMemo(() => {
    const firstRow = externalPreviewRows[0];
    if (firstRow && typeof firstRow === "object") {
      return Object.keys(firstRow as Record<string, unknown>).slice(0, 8);
    }
    return [];
  }, [externalPreviewRows]);
  const dropdownSourcePath = useMemo(() => {
    if (!selectedField || selectedField.type !== "dropdown") {
      return "";
    }

    if (selectedFieldSourceKind === "crm_field") {
      return selectedFieldSourceConfig.crmFieldSlug ?? crmSourceFieldOptions[0]?.slug ?? "";
    }

    if (selectedFieldSourceKind === "integration_field") {
      return (
        selectedFieldSourceConfig.integrationPath ??
        integrationSourcePreview?.fields[0]?.key ??
        ""
      );
    }

    return "";
  }, [
    crmSourceFieldOptions,
    integrationSourcePreview,
    selectedField,
    selectedFieldSourceConfig.crmFieldSlug,
    selectedFieldSourceConfig.integrationPath,
    selectedFieldSourceKind
  ]);
  const dropdownPreviewOptions = useMemo(() => {
    if (!selectedField || selectedField.type !== "dropdown") {
      return [];
    }

    const nextOptions = externalPreviewRows
      .map((row) => {
        if (!row || typeof row !== "object") {
          return "";
        }
        const record = row as Record<string, unknown>;
        const rawValue = dropdownSourcePath
          ? readRecordPath(record, dropdownSourcePath) ?? record[dropdownSourcePath]
          : undefined;
        return rawValue === undefined || rawValue === null ? "" : String(rawValue);
      })
      .filter((value) => value.trim().length > 0);

    return Array.from(new Set(nextOptions)).slice(0, 12);
  }, [dropdownSourcePath, externalPreviewRows, selectedField]);
  const ruleCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!draftForm) {
      return counts;
    }

    draftForm.fields.forEach((field) => {
      counts[field.id] = (draftForm.rulesByField[field.id] ?? []).filter((rule) => rule.enabled).length;
    });
    return counts;
  }, [draftForm]);

  const filteredForms = useMemo(() => {
    const query = searchValue.trim().toLowerCase();
    if (!query) {
      return forms;
    }

    return forms.filter((form) => {
      return (
        form.name.toLowerCase().includes(query) ||
        form.slug.toLowerCase().includes(query)
      );
    });
  }, [forms, searchValue]);

  const openBuilder = (form: MdrFormRecord) => {
    const cloned = structuredClone(form);
    setDraftForm(cloned);
    setSelectedFieldId(cloned.fields[0]?.id ?? "");
    setBuilderTab("layout");
    setViewMode("builder");
  };

  const handleCreateNew = () => {
    openBuilder(createDefaultFormRecord(`MDR Form ${forms.length + 1}`));
  };

  const handleDeleteForm = (formId: string) => {
    const nextForms = forms.filter((item) => item.id !== formId);
    setForms(nextForms);
    saveForms(nextForms);
  };

  const handleUpdateSelectedField = (patch: Partial<MdrFormField>) => {
    if (!draftForm || !selectedFieldId) {
      return;
    }

    const nextFields = draftForm.fields.map((field) =>
      field.id === selectedFieldId ? { ...field, ...patch } : field
    );
    setDraftForm({
      ...draftForm,
      fields: nextFields
    });
  };

  const handleAddField = (fieldType: MdrFieldType = "text") => {
    if (!draftForm) {
      return;
    }

    const nextLabel = createFieldLabel(fieldType, draftForm.fields);
    const isExternal = isExternalFieldType(fieldType);
    const nextField: MdrFormField = {
      id: `f_${uid()}`,
      key: ensureUniqueFieldKey(nextLabel, draftForm.fields),
      label: nextLabel,
      type: fieldType,
      required: false,
      sourceKind: isExternal ? "crm_field" : "manual",
      sourceConfig: isExternal
        ? {
            crmTenantId: defaultTenantId
          }
        : fieldType === "select"
          ? {
              staticOptions: ["Option 1", "Option 2"],
              manualDefaultValue: "Option 1"
            }
          : {
              manualDefaultValue: ""
            }
    };

    setDraftForm({
      ...draftForm,
      fields: [...draftForm.fields, nextField]
    });
    setSelectedFieldId(nextField.id);
  };

  const handleChangeSelectedFieldType = (nextFieldType: MdrFieldType) => {
    if (!draftForm || !selectedFieldId) {
      return;
    }

    setDraftForm({
      ...draftForm,
      fields: draftForm.fields.map((field) => {
        if (field.id !== selectedFieldId) {
          return field;
        }

        const isExternal = isExternalFieldType(nextFieldType);
        if (isExternal) {
          const preferredSourceKind: MdrFieldSourceKind =
            field.sourceKind === "integration_field" ? "integration_field" : "crm_field";
          return {
            ...field,
            type: nextFieldType,
            sourceKind: preferredSourceKind,
            sourceConfig:
              preferredSourceKind === "integration_field"
                ? {
                    integrationKey: field.sourceConfig.integrationKey ?? integrationOptions[0]?.key,
                    integrationEndpointId: field.sourceConfig.integrationEndpointId,
                    integrationPath: field.sourceConfig.integrationPath
                  }
                : {
                    crmTenantId: field.sourceConfig.crmTenantId ?? defaultTenantId,
                    crmAppSlug: field.sourceConfig.crmAppSlug,
                    crmDataSourceId: field.sourceConfig.crmDataSourceId,
                    crmFieldSlug: field.sourceConfig.crmFieldSlug,
                    crmFieldLabel: field.sourceConfig.crmFieldLabel
                  }
          };
        }

        return {
          ...field,
          type: nextFieldType,
          sourceKind: "manual",
          sourceConfig: {
            manualDefaultValue: field.sourceConfig.manualDefaultValue ?? "",
            staticOptions:
              nextFieldType === "select"
                ? field.sourceConfig.staticOptions && field.sourceConfig.staticOptions.length > 0
                  ? field.sourceConfig.staticOptions
                  : ["Option 1", "Option 2"]
                : undefined
          }
        };
      })
    });
  };

  const handleChangeSelectedFieldSourceKind = (sourceKind: MdrFieldSourceKind) => {
    if (!draftForm || !selectedFieldId || !selectedFieldIsExternal) {
      return;
    }

    if (sourceKind === "manual") {
      return;
    }

    setDraftForm({
      ...draftForm,
      fields: draftForm.fields.map((field) => {
        if (field.id !== selectedFieldId) {
          return field;
        }

        const sourceConfig =
          sourceKind === "crm_field"
            ? {
                crmTenantId: defaultTenantId,
                crmAppSlug: "",
                crmDataSourceId: "",
                crmFieldSlug: "",
                crmFieldLabel: ""
              }
            : {
                integrationKey: integrationOptions[0]?.key,
                integrationEndpointId: "",
                integrationPath: ""
              };

        return {
          ...field,
          sourceKind,
          sourceConfig
        };
      })
    });
  };

  const handlePatchSelectedFieldSourceConfig = (
    patch: Partial<MdrFormField["sourceConfig"]>
  ) => {
    if (!draftForm || !selectedFieldId) {
      return;
    }

    setDraftForm({
      ...draftForm,
      fields: draftForm.fields.map((field) => {
        if (field.id !== selectedFieldId) {
          return field;
        }

        return {
          ...field,
          sourceConfig: {
            ...field.sourceConfig,
            ...patch
          }
        };
      })
    });
  };

  const handleDragStartFieldType = (
    event: DragEvent<HTMLButtonElement>,
    fieldType: MdrFieldType
  ) => {
    event.dataTransfer.setData(FIELD_TYPE_DRAG_TYPE, fieldType);
    event.dataTransfer.effectAllowed = "copy";
  };

  const handleCanvasDragOver = (event: DragEvent<HTMLElement>) => {
    const droppedFieldType = event.dataTransfer.getData(FIELD_TYPE_DRAG_TYPE);
    const draggedFieldId =
      event.dataTransfer.getData(CANVAS_FIELD_DRAG_TYPE) || layoutDragFieldId;
    if (!isMdrFieldType(droppedFieldType) && !draggedFieldId) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = draggedFieldId ? "move" : "copy";
  };

  const reorderCanvasFields = (draggedFieldId: string, targetFieldId?: string) => {
    setDraftForm((currentDraftForm) => {
      if (!currentDraftForm) {
        return currentDraftForm;
      }

      const nextFields = [...currentDraftForm.fields];
      const sourceIndex = nextFields.findIndex((field) => field.id === draggedFieldId);
      if (sourceIndex < 0) {
        return currentDraftForm;
      }

      const [draggedField] = nextFields.splice(sourceIndex, 1);
      if (!draggedField) {
        return currentDraftForm;
      }

      if (targetFieldId) {
        const targetIndex = nextFields.findIndex((field) => field.id === targetFieldId);
        if (targetIndex >= 0) {
          nextFields.splice(targetIndex, 0, draggedField);
        } else {
          nextFields.push(draggedField);
        }
      } else {
        nextFields.push(draggedField);
      }

      return {
        ...currentDraftForm,
        fields: nextFields
      };
    });
    setSelectedFieldId(draggedFieldId);
    setLayoutDropTargetFieldId(null);
    setLayoutDragFieldId(null);
  };

  const handleCanvasDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    const draggedFieldId =
      event.dataTransfer.getData(CANVAS_FIELD_DRAG_TYPE) || layoutDragFieldId;
    if (draggedFieldId) {
      reorderCanvasFields(draggedFieldId);
      return;
    }

    const droppedFieldType = event.dataTransfer.getData(FIELD_TYPE_DRAG_TYPE);
    if (!isMdrFieldType(droppedFieldType)) {
      return;
    }

    handleAddField(droppedFieldType);
  };

  const handleCanvasFieldDragStart = (
    event: DragEvent<HTMLButtonElement>,
    fieldId: string
  ) => {
    event.dataTransfer.setData(CANVAS_FIELD_DRAG_TYPE, fieldId);
    event.dataTransfer.effectAllowed = "move";
    setLayoutDragFieldId(fieldId);
    setLayoutDropTargetFieldId(null);
  };

  const handleCanvasFieldDragEnd = () => {
    setLayoutDragFieldId(null);
    setLayoutDropTargetFieldId(null);
  };

  const handleCanvasFieldDragOver = (
    event: DragEvent<HTMLButtonElement>,
    fieldId: string
  ) => {
    const draggedFieldId =
      event.dataTransfer.getData(CANVAS_FIELD_DRAG_TYPE) || layoutDragFieldId;
    if (!draggedFieldId || draggedFieldId === fieldId) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (layoutDropTargetFieldId !== fieldId) {
      setLayoutDropTargetFieldId(fieldId);
    }
  };

  const handleCanvasFieldDragLeave = (fieldId: string) => {
    if (layoutDropTargetFieldId === fieldId) {
      setLayoutDropTargetFieldId(null);
    }
  };

  const handleCanvasFieldDrop = (
    event: DragEvent<HTMLButtonElement>,
    targetFieldId: string
  ) => {
    event.preventDefault();
    const draggedFieldId =
      event.dataTransfer.getData(CANVAS_FIELD_DRAG_TYPE) || layoutDragFieldId;
    if (!draggedFieldId || draggedFieldId === targetFieldId) {
      setLayoutDropTargetFieldId(null);
      return;
    }

    reorderCanvasFields(draggedFieldId, targetFieldId);
  };

  const handleDeleteSelectedField = () => {
    if (!draftForm || !selectedFieldId) {
      return;
    }

    const nextFields = draftForm.fields.filter((field) => field.id !== selectedFieldId);
    if (nextFields.length === 0) {
      return;
    }

    const nextRulesByField = { ...draftForm.rulesByField };
    delete nextRulesByField[selectedFieldId];

    const nextPermissions: MdrPermissionMatrix = {
      admin: { ...draftForm.permissions.admin },
      ops: { ...draftForm.permissions.ops },
      sales: { ...draftForm.permissions.sales },
      viewer: { ...draftForm.permissions.viewer }
    };
    (Object.keys(nextPermissions) as RoleId[]).forEach((roleId) => {
      delete nextPermissions[roleId][selectedFieldId];
    });

    setDraftForm({
      ...draftForm,
      fields: nextFields,
      rulesByField: nextRulesByField,
      permissions: nextPermissions
    });
    setSelectedFieldId(nextFields[0].id);
  };

  const handleMoveField = (fieldId: string, direction: -1 | 1) => {
    if (!draftForm) {
      return;
    }

    const currentIndex = draftForm.fields.findIndex((field) => field.id === fieldId);
    const targetIndex = currentIndex + direction;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= draftForm.fields.length) {
      return;
    }

    const nextFields = [...draftForm.fields];
    const currentField = nextFields[currentIndex];
    nextFields[currentIndex] = nextFields[targetIndex];
    nextFields[targetIndex] = currentField;

    setDraftForm({
      ...draftForm,
      fields: nextFields
    });
  };

  const handleOpenRuleDrawer = () => {
    if (!draftForm || !selectedFieldId) {
      return;
    }

    setRuleDraft(createDefaultRule(selectedFieldId, draftForm.fields));
    setRuleDrawerOpen(true);
  };

  const handleSaveRule = () => {
    if (!draftForm || !selectedFieldId || !ruleDraft) {
      return;
    }

    const nextRules = draftForm.rulesByField[selectedFieldId] ?? [];
    const nextRulesByField: MdrRulesByField = {
      ...draftForm.rulesByField,
      [selectedFieldId]: [ruleDraft, ...nextRules]
    };

    setDraftForm({
      ...draftForm,
      rulesByField: nextRulesByField
    });
    setRuleDrawerOpen(false);
    setRuleDraft(null);
  };

  const handleToggleRule = (ruleId: string) => {
    if (!draftForm || !selectedFieldId) {
      return;
    }

    const currentRules = draftForm.rulesByField[selectedFieldId] ?? [];
    const nextRulesByField: MdrRulesByField = {
      ...draftForm.rulesByField,
      [selectedFieldId]: currentRules.map((rule) =>
        rule.id === ruleId ? { ...rule, enabled: !rule.enabled } : rule
      )
    };

    setDraftForm({
      ...draftForm,
      rulesByField: nextRulesByField
    });
  };

  const handleDeleteRule = (ruleId: string) => {
    if (!draftForm || !selectedFieldId) {
      return;
    }

    const currentRules = draftForm.rulesByField[selectedFieldId] ?? [];
    const nextRulesByField: MdrRulesByField = {
      ...draftForm.rulesByField,
      [selectedFieldId]: currentRules.filter((rule) => rule.id !== ruleId)
    };

    setDraftForm({
      ...draftForm,
      rulesByField: nextRulesByField
    });
  };

  const handleDuplicateRule = (ruleId: string) => {
    if (!draftForm || !selectedFieldId) {
      return;
    }

    const currentRules = draftForm.rulesByField[selectedFieldId] ?? [];
    const rule = currentRules.find((item) => item.id === ruleId);
    if (!rule) {
      return;
    }

    const nextRulesByField: MdrRulesByField = {
      ...draftForm.rulesByField,
      [selectedFieldId]: [duplicateRule(rule), ...currentRules]
    };

    setDraftForm({
      ...draftForm,
      rulesByField: nextRulesByField
    });
  };

  const getPermissionCell = (roleId: RoleId, fieldId: string): MdrPermissionCell => {
    if (!draftForm) {
      return defaultPermissionCell(roleId);
    }

    return draftForm.permissions[roleId][fieldId] ?? defaultPermissionCell(roleId);
  };

  const handleTogglePermissionEnabled = (
    roleId: RoleId,
    fieldId: string,
    key: PermissionKey,
    enabled: boolean
  ) => {
    if (!draftForm) {
      return;
    }

    const rolePermissions = draftForm.permissions[roleId] ?? {};
    const currentCell = rolePermissions[fieldId] ?? defaultPermissionCell(roleId);

    const nextCell: MdrPermissionCell = {
      ...currentCell,
      [key]: {
        enabled,
        condition: enabled ? currentCell[key].condition : null
      }
    };

    if (key === "edit" && enabled && !nextCell.view.enabled) {
      nextCell.view = {
        ...nextCell.view,
        enabled: true
      };
    }

    const nextPermissions: MdrPermissionMatrix = {
      ...draftForm.permissions,
      [roleId]: {
        ...draftForm.permissions[roleId],
        [fieldId]: nextCell
      }
    };

    setDraftForm({
      ...draftForm,
      permissions: nextPermissions
    });
  };

  const handleOpenPermissionDrawer = (
    roleId: RoleId,
    fieldId: string,
    key: PermissionKey
  ) => {
    const cell = getPermissionCell(roleId, fieldId)[key];
    const mode: PermissionDraft["mode"] = !cell.enabled
      ? "never"
      : cell.condition
        ? "conditional"
        : "always";

    setPermissionContext({ roleId, fieldId, key });
    setPermissionDraft({
      mode,
      condition: cell.condition ?? createDefaultCondition(fields[0]?.id ?? fieldId)
    });
    setPermissionDrawerOpen(true);
  };

  const handleSavePermissionRule = () => {
    if (!draftForm || !permissionContext || !permissionDraft) {
      return;
    }

    const { roleId, fieldId, key } = permissionContext;
    const rolePermissions = draftForm.permissions[roleId] ?? {};
    const currentCell = rolePermissions[fieldId] ?? defaultPermissionCell(roleId);

    const nextValue: MdrPermissionValue =
      permissionDraft.mode === "never"
        ? {
            enabled: false,
            condition: null
          }
        : permissionDraft.mode === "always"
          ? {
              enabled: true,
              condition: null
            }
          : {
              enabled: true,
              condition: permissionDraft.condition
            };

    const nextCell: MdrPermissionCell = {
      ...currentCell,
      [key]: nextValue
    };

    if (key === "edit" && nextCell.edit.enabled && !nextCell.view.enabled) {
      nextCell.view = {
        ...nextCell.view,
        enabled: true
      };
    }

    const nextPermissions: MdrPermissionMatrix = {
      ...draftForm.permissions,
      [roleId]: {
        ...draftForm.permissions[roleId],
        [fieldId]: nextCell
      }
    };

    setDraftForm({
      ...draftForm,
      permissions: nextPermissions
    });
    setPermissionDrawerOpen(false);
    setPermissionContext(null);
    setPermissionDraft(null);
  };

  const handleSaveDraft = () => {
    if (!draftForm) {
      return;
    }

    const normalizedName = draftForm.name.trim() || "Untitled MDR Form";
    const normalizedSlug = toSlug(draftForm.slug.trim() || normalizedName);
    const now = nowIso();

    const nextForm: MdrFormRecord = {
      ...draftForm,
      name: normalizedName,
      slug: normalizedSlug,
      status: "draft",
      updatedAt: now
    };

    const nextForms = upsertForm(forms, nextForm);
    setForms(nextForms);
    saveForms(nextForms);
    setDraftForm(nextForm);
    setPostSavePromptFormId(nextForm.id);
  };

  const handlePostSaveChoice = (shouldCreateFlow: boolean) => {
    const formId = postSavePromptFormId;
    setPostSavePromptFormId(null);

    if (!formId) {
      return;
    }

    if (shouldCreateFlow) {
      onClose();
      onRequestFlowCreation?.(formId);
      return;
    }

    setViewMode("list");
    setDraftForm(null);
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div
        className={`overlay-card ${viewMode === "builder" ? "mdr-form-builder-modal" : "mdr-forms-modal"}`}
        onClick={(event) => event.stopPropagation()}
      >
        {viewMode === "list" ? (
          <>
            <header className="mdr-forms-header">
              <div>
                <h2>MDR Forms</h2>
                <p>Masterdata request formlarini buradan yonet.</p>
              </div>
              <div className="mdr-inline-actions">
                <button type="button" onClick={handleCreateNew}>
                  Yeni Olustur
                </button>
                <button type="button" onClick={onClose}>
                  Kapat
                </button>
              </div>
            </header>

            <div className="mdr-forms-toolbar">
              <input
                className="mdr-input"
                placeholder="Form ara..."
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
              />
            </div>

            <div className="mdr-forms-table-wrap">
              <table className="mdr-forms-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Slug</th>
                    <th>Updated</th>
                    <th>Fields</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredForms.length > 0 ? (
                    filteredForms.map((form) => (
                      <tr key={form.id}>
                        <td>
                          <strong>{form.name}</strong>
                        </td>
                        <td>
                          <span className="mdr-status-chip is-draft">{form.status}</span>
                        </td>
                        <td>
                          <code>{form.slug}</code>
                        </td>
                        <td>{toDateTime(form.updatedAt)}</td>
                        <td>{form.fields.length}</td>
                        <td>
                          <div className="mdr-inline-actions">
                            <button type="button" onClick={() => openBuilder(form)}>
                              Duzenle
                            </button>
                            <button
                              type="button"
                              className="danger"
                              onClick={() => handleDeleteForm(form.id)}
                            >
                              Sil
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6}>
                        <p className="mdr-muted">Kayit bulunamadi.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : draftForm ? (
          <>
            <header className="mdr-builder-topbar">
              <div className="mdr-builder-title-wrap">
                <h2>Form Designer</h2>
                <span className="mdr-builder-pill">Short full mock</span>
              </div>
              <div className="mdr-inline-actions">
                <button
                  type="button"
                  className="mdr-builder-ghost-button"
                  onClick={() => setViewMode("list")}
                >
                  Form List
                </button>
                <button
                  type="button"
                  className="mdr-builder-save-button"
                  onClick={handleSaveDraft}
                >
                  Save
                </button>
              </div>
            </header>

            <section className="mdr-builder-name-row">
              <label className="mdr-label" htmlFor={`mdr_form_name_${draftForm.id}`}>
                Form Name
              </label>
              <input
                id={`mdr_form_name_${draftForm.id}`}
                className="mdr-input"
                value={draftForm.name}
                onChange={(event) =>
                  setDraftForm({
                    ...draftForm,
                    name: event.target.value
                  })
                }
              />
            </section>

            <nav className="mdr-builder-tabs" aria-label="Form builder tabs">
              <button
                type="button"
                className={builderTab === "layout" ? "is-active" : ""}
                onClick={() => setBuilderTab("layout")}
              >
                Layout
              </button>
              <button
                type="button"
                className={builderTab === "logic" ? "is-active" : ""}
                onClick={() => setBuilderTab("logic")}
              >
                Logic
              </button>
              <button
                type="button"
                className={builderTab === "permissions" ? "is-active" : ""}
                onClick={() => setBuilderTab("permissions")}
              >
                Permissions
              </button>
            </nav>

            {builderTab === "layout" ? (
              <section className="mdr-builder-layout">
                <aside className="mdr-builder-card mdr-builder-palette">
                  <header className="mdr-builder-card-head">
                    <h4>Fields</h4>
                  </header>

                  <div className="mdr-builder-palette-list">
                    <div className="mdr-builder-palette-group">
                      <h5>Sabit Alanlar</h5>
                      {STATIC_FIELD_TYPES.map((fieldTypeOption) => (
                        <button
                          key={fieldTypeOption.value}
                          type="button"
                          className="mdr-builder-palette-item"
                          draggable
                          onDragStart={(event) => handleDragStartFieldType(event, fieldTypeOption.value)}
                          onClick={() => handleAddField(fieldTypeOption.value)}
                        >
                          <span className="mdr-builder-palette-dot" />
                          <span className="mdr-builder-palette-copy">
                            <strong>{fieldTypeOption.label}</strong>
                            <small>sabit</small>
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="mdr-builder-palette-group">
                      <h5>Harici Veri Alanlari</h5>
                      {EXTERNAL_FIELD_TYPES.map((fieldTypeOption) => (
                        <button
                          key={fieldTypeOption.value}
                          type="button"
                          className="mdr-builder-palette-item is-external"
                          draggable
                          onDragStart={(event) => handleDragStartFieldType(event, fieldTypeOption.value)}
                          onClick={() => handleAddField(fieldTypeOption.value)}
                        >
                          <span className="mdr-builder-palette-dot" />
                          <span className="mdr-builder-palette-copy">
                            <strong>{fieldTypeOption.label}</strong>
                            <small>crm / integration</small>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <footer className="mdr-builder-palette-footer">
                    <button type="button" className="mdr-builder-add-button" onClick={() => handleAddField("text")}>
                      + Add Field
                    </button>
                  </footer>
                </aside>

                <article
                  className="mdr-builder-card mdr-builder-canvas"
                  onDragOver={handleCanvasDragOver}
                  onDrop={handleCanvasDrop}
                >
                  <header className="mdr-builder-card-head">
                    <h4>Form Canvas</h4>
                    <small>Drag fields from left panel</small>
                  </header>

                  <div
                    className={`mdr-builder-canvas-dropzone ${
                      draftForm.fields.length === 0 ? "is-empty" : ""
                    }`}
                  >
                    {draftForm.fields.length === 0 ? (
                      <p className="mdr-muted">
                        Field eklemek icin soldaki bir tipi surukleyip buraya birak.
                      </p>
                    ) : (
                      draftForm.fields.map((field, index) => (
                        <button
                          type="button"
                          key={field.id}
                          className={`mdr-builder-canvas-field ${
                            selectedFieldId === field.id ? "is-active" : ""
                          } ${
                            layoutDragFieldId === field.id ? "is-dragging" : ""
                          } ${
                            layoutDropTargetFieldId === field.id ? "is-drop-target" : ""
                          }`}
                          draggable
                          onClick={() => setSelectedFieldId(field.id)}
                          onDragStart={(event) => handleCanvasFieldDragStart(event, field.id)}
                          onDragEnd={handleCanvasFieldDragEnd}
                          onDragOver={(event) => handleCanvasFieldDragOver(event, field.id)}
                          onDragLeave={() => handleCanvasFieldDragLeave(field.id)}
                          onDrop={(event) => handleCanvasFieldDrop(event, field.id)}
                        >
                          <span className="mdr-builder-canvas-field-copy">
                            <strong>{field.label}</strong>
                            <small>{getFieldTypeLabel(field.type)}</small>
                            <em className="mdr-field-source-badge">{describeFieldSource(field)}</em>
                          </span>
                          <span className="mdr-builder-canvas-field-actions">
                            {ruleCounts[field.id] > 0 ? (
                              <span className="mdr-builder-logic-chip">{ruleCounts[field.id]} logic</span>
                            ) : null}
                            <button
                              type="button"
                              className="mdr-builder-canvas-icon-button"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleMoveField(field.id, -1);
                              }}
                              disabled={index === 0}
                            >
                              ^
                            </button>
                            <button
                              type="button"
                              className="mdr-builder-canvas-icon-button"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleMoveField(field.id, 1);
                              }}
                              disabled={index === draftForm.fields.length - 1}
                            >
                              v
                            </button>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </article>

                <aside className="mdr-builder-card mdr-builder-properties-panel">
                  <header className="mdr-builder-card-head">
                    <h4>Field Properties</h4>
                    <button
                      type="button"
                      className="mdr-builder-button is-danger"
                      disabled={draftForm.fields.length <= 1}
                      onClick={handleDeleteSelectedField}
                    >
                      Delete Field
                    </button>
                  </header>

                  {selectedField ? (
                    <div className="mdr-builder-properties">
                      <div className="mdr-builder-properties-grid">
                        <div>
                          <label className="mdr-label" htmlFor={`field_label_${selectedField.id}`}>
                            Label
                          </label>
                          <input
                            id={`field_label_${selectedField.id}`}
                            className="mdr-input"
                            value={selectedField.label}
                            onChange={(event) =>
                              handleUpdateSelectedField({
                                label: event.target.value
                              })
                            }
                          />
                        </div>
                        <div>
                          <label className="mdr-label" htmlFor={`field_type_${selectedField.id}`}>
                            Type
                          </label>
                          <select
                            id={`field_type_${selectedField.id}`}
                            className="mdr-input"
                            value={selectedField.type}
                            onChange={(event) =>
                              handleChangeSelectedFieldType(event.target.value as MdrFieldType)
                            }
                          >
                            <optgroup label="Sabit Alanlar">
                              {STATIC_FIELD_TYPES.map((typeOption) => (
                                <option key={typeOption.value} value={typeOption.value}>
                                  {typeOption.label}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="Harici Veri Alanlari">
                              {EXTERNAL_FIELD_TYPES.map((typeOption) => (
                                <option key={typeOption.value} value={typeOption.value}>
                                  {typeOption.label}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </div>
                      </div>

                      <label className="mdr-builder-required-row">
                        <span>
                          <strong>Required</strong>
                          <small>Zorunlu alan mi?</small>
                        </span>
                        <input
                          type="checkbox"
                          checked={selectedField.required}
                          onChange={(event) =>
                            handleUpdateSelectedField({
                              required: event.target.checked
                            })
                          }
                        />
                      </label>

                      {!selectedFieldIsExternal ? (
                        <div className="mdr-builder-source-section">
                          <h5>Sabit Deger</h5>
                          {selectedField.type === "boolean" ? (
                            <label className="mdr-builder-required-row is-compact">
                              <span>
                                <strong>Default Value</strong>
                                <small>Form acildiginda ilk deger</small>
                              </span>
                              <input
                                type="checkbox"
                                checked={selectedFieldSourceConfig.manualDefaultValue === "true"}
                                onChange={(event) =>
                                  handlePatchSelectedFieldSourceConfig({
                                    manualDefaultValue: event.target.checked ? "true" : "false"
                                  })
                                }
                              />
                            </label>
                          ) : selectedField.type === "select" ? (
                            <>
                              <label className="mdr-label" htmlFor={`field_options_${selectedField.id}`}>
                                Select Options
                              </label>
                              <textarea
                                id={`field_options_${selectedField.id}`}
                                className="mdr-input mdr-textarea"
                                value={selectedFieldStaticOptions.join("\n")}
                                onChange={(event) => {
                                  const staticOptions = event.target.value
                                    .split(/\n|,/g)
                                    .map((value) => value.trim())
                                    .filter((value) => value.length > 0);
                                  const currentDefault = selectedFieldSourceConfig.manualDefaultValue ?? "";
                                  handlePatchSelectedFieldSourceConfig({
                                    staticOptions,
                                    manualDefaultValue:
                                      staticOptions.length > 0
                                        ? staticOptions.includes(currentDefault)
                                          ? currentDefault
                                          : staticOptions[0]
                                        : ""
                                  });
                                }}
                                placeholder={"Draft\nApproved\nRejected"}
                              />

                              <label className="mdr-label" htmlFor={`field_default_select_${selectedField.id}`}>
                                Default Value
                              </label>
                              <select
                                id={`field_default_select_${selectedField.id}`}
                                className="mdr-input"
                                value={selectedFieldSourceConfig.manualDefaultValue ?? ""}
                                onChange={(event) =>
                                  handlePatchSelectedFieldSourceConfig({
                                    manualDefaultValue: event.target.value
                                  })
                                }
                              >
                                <option value="">Sec</option>
                                {selectedFieldStaticOptions.map((optionValue) => (
                                  <option key={optionValue} value={optionValue}>
                                    {optionValue}
                                  </option>
                                ))}
                              </select>
                            </>
                          ) : (
                            <>
                              <label className="mdr-label" htmlFor={`field_default_${selectedField.id}`}>
                                Default Value
                              </label>
                              <input
                                id={`field_default_${selectedField.id}`}
                                className="mdr-input"
                                type={selectedField.type === "number" ? "number" : selectedField.type === "date" ? "date" : "text"}
                                value={selectedFieldSourceConfig.manualDefaultValue ?? ""}
                                onChange={(event) =>
                                  handlePatchSelectedFieldSourceConfig({
                                    manualDefaultValue: event.target.value
                                  })
                                }
                                placeholder="Opsiyonel varsayilan deger"
                              />
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="mdr-builder-source-section">
                          <h5>Harici Veri Kaynagi</h5>
                          <label className="mdr-label" htmlFor={`field_source_kind_${selectedField.id}`}>
                            Data Provider
                          </label>
                          <select
                            id={`field_source_kind_${selectedField.id}`}
                            className="mdr-input"
                            value={selectedFieldSourceKind === "integration_field" ? "integration_field" : "crm_field"}
                            onChange={(event) =>
                              handleChangeSelectedFieldSourceKind(
                                event.target.value as MdrFieldSourceKind
                              )
                            }
                          >
                            <option value="crm_field">Docyrus API Datasource</option>
                            <option value="integration_field">3. Parti Entegrasyon</option>
                          </select>

                          {selectedFieldSourceKind === "crm_field" ? (
                            <>
                              <label className="mdr-label" htmlFor={`field_source_crm_tenant_${selectedField.id}`}>
                                Tenant
                              </label>
                              <select
                                id={`field_source_crm_tenant_${selectedField.id}`}
                                className="mdr-input"
                                value={crmSourceTenantId}
                                onChange={(event) =>
                                  handlePatchSelectedFieldSourceConfig({
                                    crmTenantId: event.target.value,
                                    crmAppSlug: "",
                                    crmDataSourceId: "",
                                    crmFieldSlug: "",
                                    crmFieldLabel: ""
                                  })
                                }
                              >
                                {tenantOptions.map((tenantOption) => (
                                  <option key={tenantOption.id} value={tenantOption.id}>
                                    {tenantOption.name}
                                  </option>
                                ))}
                              </select>

                              <label className="mdr-label" htmlFor={`field_source_crm_app_${selectedField.id}`}>
                                App
                              </label>
                              <select
                                id={`field_source_crm_app_${selectedField.id}`}
                                className="mdr-input"
                                value={crmSourceAppSlug}
                                onChange={(event) =>
                                  handlePatchSelectedFieldSourceConfig({
                                    crmTenantId: crmSourceTenantId,
                                    crmAppSlug: event.target.value,
                                    crmDataSourceId: "",
                                    crmFieldSlug: "",
                                    crmFieldLabel: ""
                                  })
                                }
                              >
                                <option value="">App sec</option>
                                {crmSourceAppOptions.map((appOption) => (
                                  <option key={appOption.id} value={appOption.slug}>
                                    {appOption.name}
                                  </option>
                                ))}
                              </select>

                              <label className="mdr-label" htmlFor={`field_source_crm_ds_${selectedField.id}`}>
                                Datasource
                              </label>
                              <select
                                id={`field_source_crm_ds_${selectedField.id}`}
                                className="mdr-input"
                                value={crmSourceDataSourceId}
                                onChange={(event) =>
                                  handlePatchSelectedFieldSourceConfig({
                                    crmTenantId: crmSourceTenantId,
                                    crmAppSlug: crmSourceAppSlug,
                                    crmDataSourceId: event.target.value,
                                    crmFieldSlug: "",
                                    crmFieldLabel: ""
                                  })
                                }
                              >
                                <option value="">Datasource sec</option>
                                {crmSourceDataSourceOptions.map((dataSourceOption) => (
                                  <option
                                    key={dataSourceOption.dataSourceId}
                                    value={dataSourceOption.dataSourceId}
                                  >
                                    {dataSourceOption.name}
                                  </option>
                                ))}
                              </select>

                              {selectedField.type === "dropdown" ? (
                                <>
                                  <label className="mdr-label" htmlFor={`field_source_crm_field_${selectedField.id}`}>
                                    Dropdown Value Field
                                  </label>
                                  <select
                                    id={`field_source_crm_field_${selectedField.id}`}
                                    className="mdr-input"
                                    value={selectedFieldSourceConfig.crmFieldSlug ?? ""}
                                    onChange={(event) => {
                                      const selectedFieldOption = crmSourceFieldOptions.find(
                                        (fieldOption) => fieldOption.slug === event.target.value
                                      );
                                      handlePatchSelectedFieldSourceConfig({
                                        crmTenantId: crmSourceTenantId,
                                        crmAppSlug: crmSourceAppSlug,
                                        crmDataSourceId: crmSourceDataSourceId,
                                        crmFieldSlug: event.target.value,
                                        crmFieldLabel: selectedFieldOption?.label ?? event.target.value
                                      });
                                    }}
                                  >
                                    <option value="">Field sec</option>
                                    {crmSourceFieldOptions.map((fieldOption) => (
                                      <option key={fieldOption.slug} value={fieldOption.slug}>
                                        {fieldOption.label} ({fieldOption.type})
                                      </option>
                                    ))}
                                  </select>
                                </>
                              ) : null}
                            </>
                          ) : null}

                          {selectedFieldSourceKind === "integration_field" ? (
                            <>
                              <label className="mdr-label" htmlFor={`field_source_int_key_${selectedField.id}`}>
                                Integration
                              </label>
                              <select
                                id={`field_source_int_key_${selectedField.id}`}
                                className="mdr-input"
                                value={integrationSourceKey}
                                onChange={(event) =>
                                  handlePatchSelectedFieldSourceConfig({
                                    integrationKey: event.target.value,
                                    integrationEndpointId: "",
                                    integrationPath: ""
                                  })
                                }
                              >
                                <option value="">Integration sec</option>
                                {integrationOptions.map((integrationOption) => (
                                  <option key={integrationOption.key} value={integrationOption.key}>
                                    {integrationOption.label}
                                  </option>
                                ))}
                              </select>

                              <label className="mdr-label" htmlFor={`field_source_int_ep_${selectedField.id}`}>
                                Endpoint
                              </label>
                              <select
                                id={`field_source_int_ep_${selectedField.id}`}
                                className="mdr-input"
                                value={integrationSourceEndpointId}
                                onChange={(event) =>
                                  handlePatchSelectedFieldSourceConfig({
                                    integrationKey: integrationSourceKey,
                                    integrationEndpointId: event.target.value,
                                    integrationPath: ""
                                  })
                                }
                              >
                                <option value="">Endpoint sec</option>
                                {integrationSourceEndpointOptions.map((endpointOption) => (
                                  <option key={endpointOption.id} value={endpointOption.id}>
                                    {endpointOption.label}
                                  </option>
                                ))}
                              </select>

                              {selectedField.type === "dropdown" ? (
                                <>
                                  <label className="mdr-label" htmlFor={`field_source_int_path_${selectedField.id}`}>
                                    Dropdown Value Path
                                  </label>
                                  <input
                                    id={`field_source_int_path_${selectedField.id}`}
                                    className="mdr-input"
                                    value={selectedFieldSourceConfig.integrationPath ?? ""}
                                    onChange={(event) =>
                                      handlePatchSelectedFieldSourceConfig({
                                        integrationKey: integrationSourceKey,
                                        integrationEndpointId: integrationSourceEndpointId,
                                        integrationPath: event.target.value
                                      })
                                    }
                                    placeholder="ornek: unvan"
                                  />
                                </>
                              ) : null}
                              {integrationSourcePreview?.fields.length ? (
                                <div className="mdr-source-hints">
                                  {integrationSourcePreview.fields.slice(0, 8).map((fieldOption) => (
                                    <button
                                      type="button"
                                      key={fieldOption.key}
                                      className="mdr-source-hint-chip"
                                      onClick={() =>
                                        handlePatchSelectedFieldSourceConfig({
                                          integrationKey: integrationSourceKey,
                                          integrationEndpointId: integrationSourceEndpointId,
                                          integrationPath: fieldOption.key
                                        })
                                      }
                                    >
                                      {fieldOption.key}
                                    </button>
                                  ))}
                                </div>
                              ) : null}
                            </>
                          ) : null}

                          {selectedField.type === "dropdown" ? (
                            <div className="mdr-source-preview">
                              <h6>Dropdown Preview</h6>
                              {dropdownPreviewOptions.length > 0 ? (
                                <select
                                  className="mdr-input mdr-dropdown-preview-select"
                                  defaultValue={dropdownPreviewOptions[0]}
                                >
                                  {dropdownPreviewOptions.map((optionValue) => (
                                    <option key={optionValue} value={optionValue}>
                                      {optionValue}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <p className="mdr-muted">Preview icin kaynak secimi tamamlanmadi.</p>
                              )}
                            </div>
                          ) : (
                            <div className="mdr-source-preview">
                              <h6>Mini Table Preview</h6>
                              {externalPreviewRows.length > 0 ? (
                                <div className="mdr-mini-table-wrap">
                                  <table>
                                    <thead>
                                      <tr>
                                        {externalPreviewColumns.map((columnKey) => (
                                          <th key={columnKey}>{columnKey}</th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {externalPreviewRows.slice(0, 4).map((previewRow, rowIndex) => (
                                        <tr key={`row_${rowIndex}`}>
                                          {externalPreviewColumns.map((columnKey) => (
                                            <td key={`${rowIndex}_${columnKey}`}>
                                              {String(
                                                (previewRow as Record<string, unknown>)[columnKey] ?? "-"
                                              )}
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <p className="mdr-muted">Preview icin kaynak secimi tamamlanmadi.</p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="mdr-muted">Secili field yok.</p>
                  )}
                </aside>
              </section>
            ) : null}

            {builderTab === "logic" ? (
              <section className="mdr-form-builder-grid">
                <article className="mdr-card">
                  <header className="mdr-subsection-head">
                    <h4>Fields</h4>
                  </header>
                  <div className="mdr-step-list">
                    {draftForm.fields.map((field) => (
                      <button
                        type="button"
                        key={field.id}
                        className={`mdr-step-item ${selectedFieldId === field.id ? "is-active" : ""}`}
                        onClick={() => setSelectedFieldId(field.id)}
                      >
                        <span>{field.label}</span>
                        <small>{getFieldTypeLabel(field.type)} · {describeFieldSource(field)}</small>
                      </button>
                    ))}
                  </div>
                </article>

                <article className="mdr-card">
                  <header className="mdr-subsection-head">
                    <h4>Logic Rules for {selectedField?.label ?? "-"}</h4>
                    <button type="button" className="mdr-builder-button is-primary" onClick={handleOpenRuleDrawer}>
                      Add Rule
                    </button>
                  </header>

                  {selectedFieldRules.length > 0 ? (
                    <div className="mdr-node-list">
                      {selectedFieldRules.map((rule) => (
                        <article key={rule.id} className="mdr-node-card">
                          <div className="mdr-node-head">
                            <strong>{summarizeRule(rule, fieldsById)}</strong>
                            <div className="mdr-inline-actions">
                              <button
                                type="button"
                                className="mdr-inline-button"
                                onClick={() => handleToggleRule(rule.id)}
                              >
                                {rule.enabled ? "Disable" : "Enable"}
                              </button>
                              <button
                                type="button"
                                className="mdr-inline-button"
                                onClick={() => handleDuplicateRule(rule.id)}
                              >
                                Copy
                              </button>
                              <button
                                type="button"
                                className="mdr-inline-button is-danger"
                                onClick={() => handleDeleteRule(rule.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="mdr-muted">Bu field icin rule yok.</p>
                  )}
                </article>
              </section>
            ) : null}

            {builderTab === "permissions" ? (
              <section className="mdr-card">
                <header className="mdr-subsection-head">
                  <h4>Role x Field Permissions</h4>
                </header>

                <div className="mdr-permission-sim">
                  <strong>Simulation</strong>
                  <div className="mdr-permission-sim-grid">
                    <label className="mdr-inline-row">
                      <span>Status</span>
                      <input
                        className="mdr-input"
                        value={String(simulationData.f_status ?? "")}
                        onChange={(event) =>
                          setSimulationData((current) => ({
                            ...current,
                            f_status: event.target.value
                          }))
                        }
                      />
                    </label>
                    <label className="mdr-inline-row">
                      <span>VIP</span>
                      <input
                        type="checkbox"
                        checked={Boolean(simulationData.f_isvip)}
                        onChange={(event) =>
                          setSimulationData((current) => ({
                            ...current,
                            f_isvip: event.target.checked
                          }))
                        }
                      />
                    </label>
                    <label className="mdr-inline-row">
                      <span>Amount</span>
                      <input
                        className="mdr-input"
                        value={String(simulationData.f_amount ?? "")}
                        onChange={(event) =>
                          setSimulationData((current) => ({
                            ...current,
                            f_amount: event.target.value
                          }))
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="mdr-permission-table-wrap">
                  <table className="mdr-permission-table">
                    <thead>
                      <tr>
                        <th>Field</th>
                        {ROLES.map((role) => (
                          <th key={role.id}>{role.name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {draftForm.fields.map((field) => (
                        <tr key={field.id}>
                          <td>
                            <strong>{field.label}</strong>
                            <small>{getFieldTypeLabel(field.type)}</small>
                          </td>
                          {ROLES.map((role) => {
                            const viewPermission = getPermissionCell(role.id, field.id).view;
                            const editPermission = getPermissionCell(role.id, field.id).edit;
                            const viewActive =
                              viewPermission.enabled &&
                              (!viewPermission.condition ||
                                evaluateCondition(viewPermission.condition, simulationData, fieldsById));
                            const editActive =
                              editPermission.enabled &&
                              (!editPermission.condition ||
                                evaluateCondition(editPermission.condition, simulationData, fieldsById));

                            return (
                              <td key={role.id}>
                                <div className="mdr-permission-cell">
                                  <PermissionRow
                                    label="View"
                                    permission={viewPermission}
                                    isActive={viewActive}
                                    onToggle={(enabled) =>
                                      handleTogglePermissionEnabled(role.id, field.id, "view", enabled)
                                    }
                                    onConfigure={() =>
                                      handleOpenPermissionDrawer(role.id, field.id, "view")
                                    }
                                  />
                                  <PermissionRow
                                    label="Edit"
                                    permission={editPermission}
                                    isActive={editActive}
                                    onToggle={(enabled) =>
                                      handleTogglePermissionEnabled(role.id, field.id, "edit", enabled)
                                    }
                                    onConfigure={() =>
                                      handleOpenPermissionDrawer(role.id, field.id, "edit")
                                    }
                                  />
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </div>

      {ruleDrawerOpen && ruleDraft ? (
        <div className="mdr-inline-drawer-backdrop" onClick={() => setRuleDrawerOpen(false)}>
          <div className="mdr-inline-drawer" onClick={(event) => event.stopPropagation()}>
            <header className="mdr-subsection-head">
              <h4>Add Logic Rule</h4>
              <button type="button" onClick={() => setRuleDrawerOpen(false)}>
                Kapat
              </button>
            </header>

            <label className="mdr-label">Trigger</label>
            <div className="mdr-inline-row">
              <select
                className="mdr-input"
                value={ruleDraft.trigger}
                onChange={(event) =>
                  setRuleDraft((current) =>
                    current
                      ? {
                          ...current,
                          trigger: event.target.value as MdrRuleTrigger
                        }
                      : null
                  )
                }
              >
                {TRIGGERS.map((trigger) => (
                  <option key={trigger.value} value={trigger.value}>
                    {trigger.label}
                  </option>
                ))}
              </select>
              <select
                className="mdr-input"
                value={ruleDraft.triggerFieldId}
                onChange={(event) =>
                  setRuleDraft((current) =>
                    current
                      ? {
                          ...current,
                          triggerFieldId: event.target.value,
                          condition: {
                            ...current.condition,
                            fieldId: event.target.value
                          }
                        }
                      : null
                  )
                }
                disabled={ruleDraft.trigger === "onLoad"}
              >
                {fields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.label}
                  </option>
                ))}
              </select>
            </div>

            <label className="mdr-label">Condition</label>
            <div className="mdr-inline-row">
              <select
                className="mdr-input"
                value={ruleDraft.condition.fieldId}
                onChange={(event) =>
                  setRuleDraft((current) =>
                    current
                      ? {
                          ...current,
                          condition: {
                            ...current.condition,
                            fieldId: event.target.value
                          }
                        }
                      : null
                  )
                }
              >
                {fields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.label}
                  </option>
                ))}
              </select>
              <select
                className="mdr-input"
                value={ruleDraft.condition.op}
                onChange={(event) =>
                  setRuleDraft((current) =>
                    current
                      ? {
                          ...current,
                          condition: {
                            ...current.condition,
                            op: event.target.value as MdrRuleOperator
                          }
                        }
                      : null
                  )
                }
              >
                {OPERATORS.map((operator) => (
                  <option key={operator.value} value={operator.value}>
                    {operator.label}
                  </option>
                ))}
              </select>
              {opNeedsValue(ruleDraft.condition.op) ? (
                <input
                  className="mdr-input"
                  value={ruleDraft.condition.value}
                  onChange={(event) =>
                    setRuleDraft((current) =>
                      current
                        ? {
                            ...current,
                            condition: {
                              ...current.condition,
                              value: event.target.value
                            }
                          }
                        : null
                    )
                  }
                  placeholder="Value"
                />
              ) : null}
            </div>

            <label className="mdr-label">Action</label>
            <div className="mdr-inline-row">
              <select
                className="mdr-input"
                value={ruleDraft.action.type}
                onChange={(event) =>
                  setRuleDraft((current) => {
                    if (!current) {
                      return null;
                    }

                    const actionType = event.target.value as MdrRuleActionType;
                    return {
                      ...current,
                      action: {
                        ...current.action,
                        type: actionType,
                        value:
                          actionType === "setRequired" || actionType === "setReadonly"
                            ? true
                            : ""
                      }
                    };
                  })
                }
              >
                {ACTIONS.map((action) => (
                  <option key={action.value} value={action.value}>
                    {action.label}
                  </option>
                ))}
              </select>
              <select
                className="mdr-input"
                value={ruleDraft.action.targetFieldId}
                onChange={(event) =>
                  setRuleDraft((current) =>
                    current
                      ? {
                          ...current,
                          action: {
                            ...current.action,
                            targetFieldId: event.target.value
                          }
                        }
                      : null
                  )
                }
              >
                {fields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.label}
                  </option>
                ))}
              </select>
            </div>

            {ruleDraft.action.type === "setValue" ? (
              <input
                className="mdr-input"
                value={String(ruleDraft.action.value)}
                onChange={(event) =>
                  setRuleDraft((current) =>
                    current
                      ? {
                          ...current,
                          action: {
                            ...current.action,
                            value: event.target.value
                          }
                        }
                      : null
                  )
                }
              />
            ) : null}

            {ruleDraft.action.type === "setRequired" || ruleDraft.action.type === "setReadonly" ? (
              <label className="mdr-checkbox-item">
                <input
                  type="checkbox"
                  checked={Boolean(ruleDraft.action.value)}
                  onChange={(event) =>
                    setRuleDraft((current) =>
                      current
                        ? {
                            ...current,
                            action: {
                              ...current.action,
                              value: event.target.checked
                            }
                          }
                        : null
                    )
                  }
                />
                Value
              </label>
            ) : null}

            <div className="overlay-actions">
              <button type="button" onClick={() => setRuleDrawerOpen(false)}>
                Cancel
              </button>
              <button type="button" className="is-primary" onClick={handleSaveRule}>
                Save rule
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {permissionDrawerOpen && permissionContext && permissionDraft ? (
        <div className="mdr-inline-drawer-backdrop" onClick={() => setPermissionDrawerOpen(false)}>
          <div className="mdr-inline-drawer" onClick={(event) => event.stopPropagation()}>
            <header className="mdr-subsection-head">
              <h4>Permission Rule</h4>
              <button type="button" onClick={() => setPermissionDrawerOpen(false)}>
                Kapat
              </button>
            </header>

            <p className="mdr-muted">
              {ROLES.find((role) => role.id === permissionContext.roleId)?.name} /{" "}
              {fieldsById.get(permissionContext.fieldId)?.label} / {permissionContext.key}
            </p>

            <label className="mdr-label">Mode</label>
            <select
              className="mdr-input"
              value={permissionDraft.mode}
              onChange={(event) =>
                setPermissionDraft({
                  ...permissionDraft,
                  mode: event.target.value as PermissionDraft["mode"]
                })
              }
            >
              <option value="always">Always</option>
              <option value="conditional">When</option>
              <option value="never">Never</option>
            </select>

            {permissionDraft.mode === "conditional" ? (
              <>
                <label className="mdr-label">Condition</label>
                <div className="mdr-inline-row">
                  <select
                    className="mdr-input"
                    value={permissionDraft.condition.fieldId}
                    onChange={(event) =>
                      setPermissionDraft({
                        ...permissionDraft,
                        condition: {
                          ...permissionDraft.condition,
                          fieldId: event.target.value
                        }
                      })
                    }
                  >
                    {fields.map((field) => (
                      <option key={field.id} value={field.id}>
                        {field.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="mdr-input"
                    value={permissionDraft.condition.op}
                    onChange={(event) =>
                      setPermissionDraft({
                        ...permissionDraft,
                        condition: {
                          ...permissionDraft.condition,
                          op: event.target.value as MdrRuleOperator
                        }
                      })
                    }
                  >
                    {OPERATORS.map((operator) => (
                      <option key={operator.value} value={operator.value}>
                        {operator.label}
                      </option>
                    ))}
                  </select>
                  {opNeedsValue(permissionDraft.condition.op) ? (
                    <input
                      className="mdr-input"
                      value={permissionDraft.condition.value}
                      onChange={(event) =>
                        setPermissionDraft({
                          ...permissionDraft,
                          condition: {
                            ...permissionDraft.condition,
                            value: event.target.value
                          }
                        })
                      }
                    />
                  ) : null}
                </div>
              </>
            ) : null}

            <div className="overlay-actions">
              <button type="button" onClick={() => setPermissionDrawerOpen(false)}>
                Cancel
              </button>
              <button type="button" className="is-primary" onClick={handleSavePermissionRule}>
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {postSavePromptFormId ? (
        <div className="mdr-inline-drawer-backdrop" onClick={() => handlePostSaveChoice(false)}>
          <div className="mdr-inline-confirm" onClick={(event) => event.stopPropagation()}>
            <h4>Draft kaydedildi</h4>
            <p>Hemen request flow olusturmak ister misin?</p>
            <div className="overlay-actions">
              <button type="button" onClick={() => handlePostSaveChoice(false)}>
                Hayir
              </button>
              <button type="button" className="is-primary" onClick={() => handlePostSaveChoice(true)}>
                Evet, flow'a gec
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface PermissionRowProps {
  label: string;
  permission: MdrPermissionValue;
  isActive: boolean;
  onToggle: (enabled: boolean) => void;
  onConfigure: () => void;
}

function PermissionRow({ label, permission, isActive, onToggle, onConfigure }: PermissionRowProps) {
  const mode = toPermissionMode(permission);
  const modeLabel = mode === "When" ? (isActive ? "When (active)" : "When (inactive)") : mode;

  return (
    <div className="mdr-permission-row">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={permission.enabled}
        onChange={(event) => onToggle(event.target.checked)}
      />
      <button type="button" onClick={onConfigure}>
        {modeLabel}
      </button>
    </div>
  );
}
