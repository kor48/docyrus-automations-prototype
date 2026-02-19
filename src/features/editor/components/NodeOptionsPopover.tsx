import { useEffect, useMemo, useRef, useState } from "react";
import type { IntegrationEndpointOption, IntegrationEndpointPreview } from "../model/integrationCatalog";
import type {
  CrmNodeOperation,
  CrmNodeResourceType,
  MdrApprovalAssigneeMode,
  IntegrationOption,
  MdrApprovalMode,
  MdrApprovalTimeoutAction,
  MdrNotificationChannel,
  NodeErrorPolicy,
  TenantAppOption,
  TenantDataSourceFieldOption,
  TenantDataSourceOption,
  TenantTemplateOption,
  TenantTemplateVariableOption,
  TenantOption,
  WaitConditionOperator,
  WaitDurationUnit,
  WaitNodeMode,
  WorkflowNode
} from "../model/types";

const MAPPING_TOKEN_DRAG_TYPE = "application/x-node-mapping-token";
const AI_SYSTEM_PROMPT_TARGET = "__ai_system_prompt__";

type CrmStep = "tenant" | "app" | "datasource" | "template" | "fields";
type NodePopupTab = "config" | "error";
const AI_MODEL_OPTIONS = [
  { value: "gpt-4.1", label: "GPT-4.1" },
  { value: "gpt-4.1-mini", label: "GPT-4.1 Mini" },
  { value: "gpt-4o-mini", label: "GPT-4o Mini" },
  { value: "o4-mini", label: "o4-mini" }
];

export interface MappingSourceFieldOption {
  path: string;
  token: string;
  sample: string;
  valueType: string;
}

export interface MappingNodeSourceOption {
  nodeId: string;
  nodeTitle: string;
  nodeKind: string;
  previewJson: string;
  fields: MappingSourceFieldOption[];
}

export interface MappingInputFieldOption {
  key: string;
  label: string;
  hint: string;
}

interface MdrFormOption {
  id: string;
  name: string;
  slug: string;
}

interface MdrApproverOption {
  id: string;
  name: string;
  role: string;
  email: string;
}

interface NodeOptionsPopoverProps {
  node: WorkflowNode;
  position: { x: number; y: number };
  integrationOptions: IntegrationOption[];
  integrationEndpoints: IntegrationEndpointOption[];
  integrationPreview: IntegrationEndpointPreview | null;
  connectedExternalDatasourceName: string | null;
  isIntegrationLoggedIn: boolean;
  isIntegrationLoginPending: boolean;
  selectedIntegrationEndpointId?: string;
  isIntegrationEndpointRunning: boolean;
  tenantOptions: TenantOption[];
  crmAppOptions: TenantAppOption[];
  crmDataSourceOptions: TenantDataSourceOption[];
  crmFieldOptions: TenantDataSourceFieldOption[];
  crmResourceType: CrmNodeResourceType;
  crmOperation: CrmNodeOperation;
  crmTemplateOptions: TenantTemplateOption[];
  crmTemplateVariables: TenantTemplateVariableOption[];
  mdrFormOptions: MdrFormOption[];
  mdrFormStepOptions: Array<{ id: string; name: string }>;
  mdrRoleOptions: string[];
  mdrApproverOptions: MdrApproverOption[];
  isSelectedCrmDatasourceExternal: boolean;
  crmExternalLoading: boolean;
  crmExternalRows: Record<string, unknown>[];
  upstreamNodeSources: MappingNodeSourceOption[];
  nodeInputFields: MappingInputFieldOption[];
  mappingAssignments: Record<string, string>;
  onAssignMappingField: (fieldKey: string, token: string) => void;
  onClearMappingField: (fieldKey: string) => void;
  onSelectIntegration: (nodeId: string, integrationKey: string) => void;
  onLoginIntegration: (nodeId: string) => void;
  onRunIntegrationEndpoint: (nodeId: string, endpointId: string) => void;
  onOpenExternalDatasourceMapping: (nodeId: string) => void;
  onOpenExternalDatasourceMenu: () => void;
  onSetCrmResourceType: (nodeId: string, resourceType: CrmNodeResourceType) => void;
  onSetCrmOperation: (nodeId: string, operation: CrmNodeOperation) => void;
  onSelectCrmTenant: (nodeId: string, tenantId: string) => void;
  onSelectCrmApp: (nodeId: string, appSlug: string) => void;
  onSelectCrmDataSource: (nodeId: string, dataSourceId: string) => void;
  onSelectCrmTemplate: (nodeId: string, templateId: string) => void;
  isCodeAiGenerating: boolean;
  onChangeCodePrompt: (nodeId: string, prompt: string) => void;
  onGenerateCodeWithAi: (nodeId: string, prompt: string) => void;
  onChangeCodeScript: (nodeId: string, script: string) => void;
  onChangeAiModel: (nodeId: string, model: string) => void;
  onChangeAiSystemPrompt: (nodeId: string, systemPrompt: string) => void;
  onChangeAiOutputSchema: (nodeId: string, outputSchema: string) => void;
  onChangeAiTemperature: (nodeId: string, temperature: number) => void;
  onChangeWaitMode: (nodeId: string, mode: WaitNodeMode) => void;
  onChangeWaitDurationValue: (nodeId: string, value: number) => void;
  onChangeWaitDurationUnit: (nodeId: string, unit: WaitDurationUnit) => void;
  onChangeWaitConditionOperator: (nodeId: string, operator: WaitConditionOperator) => void;
  onChangeWaitExpectedValue: (nodeId: string, value: string) => void;
  onChangeWaitEventName: (nodeId: string, eventName: string) => void;
  onChangeWaitEventTimeoutSeconds: (nodeId: string, timeoutSeconds: number) => void;
  onChangeMdrFormSelection: (nodeId: string, formId: string, formName: string, formSlug: string) => void;
  onChangeMdrFormStep: (nodeId: string, stepId: string, stepName: string) => void;
  onChangeMdrApprovalForm: (nodeId: string, formId: string, formName: string, formSlug: string) => void;
  onChangeMdrApprovalMode: (nodeId: string, mode: MdrApprovalMode) => void;
  onChangeMdrApprovalAssigneeMode: (
    nodeId: string,
    assigneeMode: MdrApprovalAssigneeMode
  ) => void;
  onChangeMdrApprovalRoles: (nodeId: string, roles: string[]) => void;
  onChangeMdrApprovalUsers: (nodeId: string, userIds: string[]) => void;
  onChangeMdrApprovalMinApprovals: (nodeId: string, minApprovals: number) => void;
  onChangeMdrApprovalSlaMinutes: (nodeId: string, slaMinutes: number) => void;
  onChangeMdrApprovalTimeoutAction: (
    nodeId: string,
    timeoutAction: MdrApprovalTimeoutAction
  ) => void;
  onChangeMdrNotificationChannels: (
    nodeId: string,
    channels: MdrNotificationChannel[]
  ) => void;
  onChangeNodeErrorPolicy: (nodeId: string, policy: NodeErrorPolicy) => void;
  onChangeNodeMaxRetries: (nodeId: string, retries: number) => void;
  onChangeNodeRetryDelay: (nodeId: string, delayMs: number) => void;
  onChangeNodeFallbackOutput: (nodeId: string, fallbackJson: string) => void;
}

function createRowsJson(rows: Record<string, unknown>[]): string {
  return JSON.stringify(rows, null, 2);
}

export default function NodeOptionsPopover({
  node,
  position,
  integrationOptions,
  integrationEndpoints,
  integrationPreview,
  connectedExternalDatasourceName,
  isIntegrationLoggedIn,
  isIntegrationLoginPending,
  selectedIntegrationEndpointId,
  isIntegrationEndpointRunning,
  tenantOptions,
  crmAppOptions,
  crmDataSourceOptions,
  crmFieldOptions,
  crmResourceType,
  crmOperation,
  crmTemplateOptions,
  crmTemplateVariables,
  mdrFormOptions,
  mdrFormStepOptions,
  mdrRoleOptions,
  mdrApproverOptions,
  isSelectedCrmDatasourceExternal,
  crmExternalLoading,
  crmExternalRows,
  upstreamNodeSources,
  nodeInputFields,
  mappingAssignments,
  onAssignMappingField,
  onClearMappingField,
  onSelectIntegration,
  onLoginIntegration,
  onRunIntegrationEndpoint,
  onOpenExternalDatasourceMapping,
  onOpenExternalDatasourceMenu,
  onSetCrmResourceType,
  onSetCrmOperation,
  onSelectCrmTenant,
  onSelectCrmApp,
  onSelectCrmDataSource,
  onSelectCrmTemplate,
  isCodeAiGenerating,
  onChangeCodePrompt,
  onGenerateCodeWithAi,
  onChangeCodeScript,
  onChangeAiModel,
  onChangeAiSystemPrompt,
  onChangeAiOutputSchema,
  onChangeAiTemperature,
  onChangeWaitMode,
  onChangeWaitDurationValue,
  onChangeWaitDurationUnit,
  onChangeWaitConditionOperator,
  onChangeWaitExpectedValue,
  onChangeWaitEventName,
  onChangeWaitEventTimeoutSeconds,
  onChangeMdrFormSelection,
  onChangeMdrFormStep,
  onChangeMdrApprovalForm,
  onChangeMdrApprovalMode,
  onChangeMdrApprovalAssigneeMode,
  onChangeMdrApprovalRoles,
  onChangeMdrApprovalUsers,
  onChangeMdrApprovalMinApprovals,
  onChangeMdrApprovalSlaMinutes,
  onChangeMdrApprovalTimeoutAction,
  onChangeMdrNotificationChannels,
  onChangeNodeErrorPolicy,
  onChangeNodeMaxRetries,
  onChangeNodeRetryDelay,
  onChangeNodeFallbackOutput
}: NodeOptionsPopoverProps) {
  const [openCrmStep, setOpenCrmStep] = useState<CrmStep>("tenant");
  const [activeTab, setActiveTab] = useState<NodePopupTab>("config");
  const [jsonEditorValue, setJsonEditorValue] = useState("{}");
  const [expandedSourceNodeIds, setExpandedSourceNodeIds] = useState<string[]>([]);
  const [activeInputFieldKey, setActiveInputFieldKey] = useState<string | null>(null);
  const [isIntegrationPickerOpen, setIsIntegrationPickerOpen] = useState(false);
  const [bundlePopupState, setBundlePopupState] = useState<{
    fieldKey: string;
    x: number;
    y: number;
  } | null>(null);
  const [bundleSearchTerm, setBundleSearchTerm] = useState("");
  const bundlePopupRef = useRef<HTMLDivElement | null>(null);
  const integrationPickerRef = useRef<HTMLDivElement | null>(null);

  const selectedCrmTenantId = typeof node.data.crmTenantId === "string" ? node.data.crmTenantId : undefined;
  const selectedCrmAppSlug = typeof node.data.crmAppSlug === "string" ? node.data.crmAppSlug : undefined;
  const selectedCrmDataSourceId =
    typeof node.data.crmDataSourceId === "string" ? node.data.crmDataSourceId : undefined;
  const selectedCrmTemplateId =
    typeof node.data.crmTemplateId === "string" ? node.data.crmTemplateId : undefined;
  const selectedCrmResourceType: CrmNodeResourceType =
    crmResourceType === "template" ? "template" : "datasource";
  const selectedTenantOption = useMemo(
    () => tenantOptions.find((tenant) => tenant.id === selectedCrmTenantId),
    [selectedCrmTenantId, tenantOptions]
  );
  const selectedAppOption = useMemo(
    () => crmAppOptions.find((appOption) => appOption.slug === selectedCrmAppSlug),
    [crmAppOptions, selectedCrmAppSlug]
  );
  const selectedDataSourceOption = useMemo(
    () => crmDataSourceOptions.find((option) => option.dataSourceId === selectedCrmDataSourceId),
    [crmDataSourceOptions, selectedCrmDataSourceId]
  );
  const selectedTemplateOption = useMemo(
    () => crmTemplateOptions.find((option) => option.templateId === selectedCrmTemplateId),
    [crmTemplateOptions, selectedCrmTemplateId]
  );

  const selectedIntegrationKey = typeof node.data.integrationKey === "string" ? node.data.integrationKey : undefined;
  const sortedIntegrationOptions = useMemo(
    () => [...integrationOptions].sort((left, right) => left.label.localeCompare(right.label)),
    [integrationOptions]
  );
  const selectedIntegrationOption = useMemo(
    () => integrationOptions.find((option) => option.key === selectedIntegrationKey),
    [integrationOptions, selectedIntegrationKey]
  );
  const codePrompt = typeof node.data.codePrompt === "string" ? node.data.codePrompt : "";
  const codeScript = typeof node.data.codeScript === "string" ? node.data.codeScript : "";
  const aiModel = typeof node.data.aiModel === "string" ? node.data.aiModel : "gpt-4.1-mini";
  const aiSystemPrompt = typeof node.data.aiSystemPrompt === "string" ? node.data.aiSystemPrompt : "";
  const aiOutputSchema = typeof node.data.aiOutputSchema === "string" ? node.data.aiOutputSchema : "";
  const aiTemperature =
    typeof node.data.aiTemperature === "number" && Number.isFinite(node.data.aiTemperature)
      ? Math.max(0, Math.min(1, node.data.aiTemperature))
      : 0.2;
  const waitMode: WaitNodeMode =
    node.data.waitMode === "condition" || node.data.waitMode === "event"
      ? node.data.waitMode
      : "duration";
  const waitDurationValue =
    typeof node.data.waitDurationValue === "number" && Number.isFinite(node.data.waitDurationValue)
      ? Math.max(1, Math.min(365, Math.round(node.data.waitDurationValue)))
      : 1;
  const waitDurationUnit: WaitDurationUnit =
    node.data.waitDurationUnit === "seconds" ||
    node.data.waitDurationUnit === "minutes" ||
    node.data.waitDurationUnit === "hours"
      ? node.data.waitDurationUnit
      : "days";
  const waitConditionOperator: WaitConditionOperator =
    node.data.waitConditionOperator === "not_equals" ||
    node.data.waitConditionOperator === "contains" ||
    node.data.waitConditionOperator === "exists" ||
    node.data.waitConditionOperator === "gt" ||
    node.data.waitConditionOperator === "lt"
      ? node.data.waitConditionOperator
      : "equals";
  const waitExpectedValue =
    typeof node.data.waitExpectedValue === "string" ? node.data.waitExpectedValue : "true";
  const waitEventName = typeof node.data.waitEventName === "string" ? node.data.waitEventName : "";
  const waitEventTimeoutSeconds =
    typeof node.data.waitEventTimeoutSeconds === "number" && Number.isFinite(node.data.waitEventTimeoutSeconds)
      ? Math.max(10, Math.min(86400, Math.round(node.data.waitEventTimeoutSeconds)))
      : 3600;
  const mdrFormId = typeof node.data.mdrFormId === "string" ? node.data.mdrFormId : "";
  const mdrFormStepId =
    typeof node.data.mdrFormStepId === "string" ? node.data.mdrFormStepId : "";
  const mdrApprovalMode: MdrApprovalMode =
    node.data.mdrApprovalMode === "parallel" ? "parallel" : "sequential";
  const mdrApprovalAssigneeMode: MdrApprovalAssigneeMode =
    node.data.mdrApprovalAssigneeMode === "user" || node.data.mdrApprovalAssigneeMode === "mixed"
      ? node.data.mdrApprovalAssigneeMode
      : "role";
  const mdrApprovalRoles = Array.isArray(node.data.mdrApprovalRoles)
    ? node.data.mdrApprovalRoles.filter((role): role is string => typeof role === "string")
    : [];
  const mdrApprovalUsers = Array.isArray(node.data.mdrApprovalUsers)
    ? node.data.mdrApprovalUsers.filter((userId): userId is string => typeof userId === "string")
    : [];
  const mdrApprovalFormId =
    typeof node.data.mdrApprovalFormId === "string" ? node.data.mdrApprovalFormId : "";
  const mdrApprovalMinApprovals =
    typeof node.data.mdrApprovalMinApprovals === "number" &&
    Number.isFinite(node.data.mdrApprovalMinApprovals)
      ? Math.max(1, Math.min(20, Math.round(node.data.mdrApprovalMinApprovals)))
      : 1;
  const mdrApprovalSlaMinutes =
    typeof node.data.mdrApprovalSlaMinutes === "number" &&
    Number.isFinite(node.data.mdrApprovalSlaMinutes)
      ? Math.max(1, Math.min(10080, Math.round(node.data.mdrApprovalSlaMinutes)))
      : 60;
  const mdrApprovalTimeoutAction: MdrApprovalTimeoutAction =
    node.data.mdrApprovalTimeoutAction === "escalate" ||
    node.data.mdrApprovalTimeoutAction === "auto_reject"
      ? node.data.mdrApprovalTimeoutAction
      : "continue_with_warning";
  const mdrNotificationChannels = Array.isArray(node.data.mdrNotificationChannels)
    ? (node.data.mdrNotificationChannels.filter(
        (channel): channel is MdrNotificationChannel =>
          channel === "push" || channel === "email" || channel === "integration"
      ) as MdrNotificationChannel[])
    : ["push"];
  const nodeErrorPolicy: NodeErrorPolicy =
    node.data.errorPolicy === "continue" || node.data.errorPolicy === "fallback"
      ? node.data.errorPolicy
      : "stop";
  const nodeMaxRetries =
    typeof node.data.maxRetries === "number" && Number.isFinite(node.data.maxRetries)
      ? Math.max(0, Math.min(5, Math.round(node.data.maxRetries)))
      : 0;
  const nodeRetryDelay =
    typeof node.data.retryDelayMs === "number" && Number.isFinite(node.data.retryDelayMs)
      ? Math.max(100, Math.min(10000, Math.round(node.data.retryDelayMs)))
      : 450;
  const nodeFallbackOutput =
    typeof node.data.fallbackOutputJson === "string" ? node.data.fallbackOutputJson : "{\n  \"handled\": true\n}";
  const nodeLastErrorMessage = typeof node.data.lastErrorMessage === "string" ? node.data.lastErrorMessage : "";
  const activeInputField = useMemo(
    () => nodeInputFields.find((fieldOption) => fieldOption.key === activeInputFieldKey) ?? null,
    [activeInputFieldKey, nodeInputFields]
  );

  const parsedUpstreamNodeSources = useMemo(
    () =>
      upstreamNodeSources.map((sourceNode) => {
        try {
          return {
            ...sourceNode,
            parsedJson: JSON.parse(sourceNode.previewJson) as unknown
          };
        } catch {
          return {
            ...sourceNode,
            parsedJson: {}
          };
        }
      }),
    [upstreamNodeSources]
  );

  useEffect(() => {
    if (node.data.kind !== "crm") {
      return;
    }

    if (!selectedCrmTenantId) {
      setOpenCrmStep("tenant");
      return;
    }

    if (selectedCrmResourceType === "template") {
      if (!selectedCrmTemplateId) {
        setOpenCrmStep("template");
        return;
      }

      setOpenCrmStep("fields");
      return;
    }

    if (!selectedCrmAppSlug) {
      setOpenCrmStep("app");
      return;
    }

    if (!selectedCrmDataSourceId) {
      setOpenCrmStep("datasource");
      return;
    }

    setOpenCrmStep("fields");
  }, [
    node.id,
    node.data.kind,
    selectedCrmAppSlug,
    selectedCrmDataSourceId,
    selectedCrmResourceType,
    selectedCrmTemplateId,
    selectedCrmTenantId
  ]);

  useEffect(() => {
    if (!integrationPreview) {
      setJsonEditorValue("{}");
      return;
    }

    setJsonEditorValue(createRowsJson(integrationPreview.rows));
  }, [integrationPreview, node.id]);

  useEffect(() => {
    if (upstreamNodeSources.length === 0) {
      setExpandedSourceNodeIds([]);
      return;
    }

    const validNodeIds = new Set(upstreamNodeSources.map((sourceNode) => sourceNode.nodeId));
    setExpandedSourceNodeIds((currentExpandedIds) => {
      const filtered = currentExpandedIds.filter((nodeId) => validNodeIds.has(nodeId));
      if (filtered.length > 0) {
        return filtered;
      }

      return [upstreamNodeSources[0].nodeId];
    });
  }, [upstreamNodeSources]);

  const insertMappingToken = (token: string) => {
    if (!activeInputFieldKey) {
      return;
    }

    if (activeInputFieldKey === AI_SYSTEM_PROMPT_TARGET) {
      const currentSystemPrompt =
        typeof node.data.aiSystemPrompt === "string" ? node.data.aiSystemPrompt : "";
      const separator =
        currentSystemPrompt.length === 0 || currentSystemPrompt.endsWith("\n") ? "" : "\n";
      onChangeAiSystemPrompt(node.id, `${currentSystemPrompt}${separator}${token}`);
      return;
    }

    onAssignMappingField(activeInputFieldKey, token);
  };

  const toggleSourceNode = (nodeId: string) => {
    setExpandedSourceNodeIds((currentExpandedIds) => {
      if (currentExpandedIds.includes(nodeId)) {
        return currentExpandedIds.filter((id) => id !== nodeId);
      }

      return [...currentExpandedIds, nodeId];
    });
  };

  useEffect(() => {
    if (
      activeInputFieldKey &&
      activeInputFieldKey !== AI_SYSTEM_PROMPT_TARGET &&
      !nodeInputFields.some((fieldOption) => fieldOption.key === activeInputFieldKey)
    ) {
      setActiveInputFieldKey(null);
      setBundlePopupState(null);
    }
  }, [activeInputFieldKey, nodeInputFields]);

  useEffect(() => {
    setBundleSearchTerm("");
  }, [node.id]);

  useEffect(() => {
    setActiveTab("config");
    setBundlePopupState(null);
  }, [node.id]);

  useEffect(() => {
    if (activeTab !== "config") {
      setBundlePopupState(null);
      setActiveInputFieldKey(null);
    }
  }, [activeTab]);

  useEffect(() => {
    if (!isIntegrationPickerOpen) {
      return;
    }

    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      if (integrationPickerRef.current?.contains(target)) {
        return;
      }

      setIsIntegrationPickerOpen(false);
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsIntegrationPickerOpen(false);
      }
    };

    window.addEventListener("mousedown", closeOnOutsideClick);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("mousedown", closeOnOutsideClick);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isIntegrationPickerOpen]);

  useEffect(() => {
    if (!bundlePopupState) {
      return;
    }

    const closePopupOnOutsideClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      if (bundlePopupRef.current?.contains(target)) {
        return;
      }

      if (target.closest(".mapping-target-item")) {
        return;
      }

      setBundlePopupState(null);
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setBundlePopupState(null);
      }
    };

    window.addEventListener("mousedown", closePopupOnOutsideClick);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("mousedown", closePopupOnOutsideClick);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [bundlePopupState]);

  const openBundlePopupForField = (fieldKey: string, sourceElement: HTMLElement) => {
    const popupWidth = 420;
    const popupHeight = 560;
    const sourceRect = sourceElement.getBoundingClientRect();
    const gap = 10;

    let nextX = sourceRect.right + gap;
    let nextY = sourceRect.top;

    if (nextX + popupWidth > window.innerWidth - 8) {
      nextX = sourceRect.left - popupWidth - gap;
    }
    if (nextX < 8) {
      nextX = 8;
    }

    if (nextY + popupHeight > window.innerHeight - 8) {
      nextY = window.innerHeight - popupHeight - 8;
    }
    if (nextY < 8) {
      nextY = 8;
    }

    setActiveInputFieldKey(fieldKey);
    setBundlePopupState({
      fieldKey,
      x: nextX,
      y: nextY
    });
  };

  const bundleSearchTermNormalized = bundleSearchTerm.trim().toLowerCase();
  const filteredBundleSources = useMemo(() => {
    if (!bundleSearchTermNormalized) {
      return parsedUpstreamNodeSources;
    }

    return parsedUpstreamNodeSources.filter((sourceNode) => {
      if (sourceNode.nodeTitle.toLowerCase().includes(bundleSearchTermNormalized)) {
        return true;
      }

      return sourceNode.fields.some(
        (fieldOption) =>
          fieldOption.path.toLowerCase().includes(bundleSearchTermNormalized) ||
          fieldOption.sample.toLowerCase().includes(bundleSearchTermNormalized)
      );
    });
  }, [bundleSearchTermNormalized, parsedUpstreamNodeSources]);

  const renderJsonValuePreview = (value: unknown) => {
    if (value === null) {
      return "null";
    }

    if (typeof value === "string") {
      return `"${value}"`;
    }

    if (typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }

    if (Array.isArray(value)) {
      return `[${value.length}]`;
    }

    if (value && typeof value === "object") {
      return "{...}";
    }

    return "undefined";
  };

  const renderJsonTree = (sourceNodeId: string, value: unknown, pathPrefix = "", depth = 0): JSX.Element => {
    if (value === null || value === undefined) {
      return (
        <div className="mapping-json-line" style={{ paddingLeft: `${depth * 14}px` }}>
          <span className="mapping-json-value">{renderJsonValuePreview(value)}</span>
        </div>
      );
    }

    if (Array.isArray(value)) {
      return (
        <div className="mapping-json-tree">
          {value.slice(0, 25).map((item, itemIndex) => {
            const itemPath = pathPrefix ? `${pathPrefix}.${itemIndex}` : `${itemIndex}`;
            const itemToken = `{{${sourceNodeId}.${itemPath}}}`;
            const isNested = item !== null && typeof item === "object";

            return (
              <div key={itemPath}>
                <div className="mapping-json-line" style={{ paddingLeft: `${depth * 14}px` }}>
                  <span
                    className="mapping-json-key mapping-json-key-index"
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData(MAPPING_TOKEN_DRAG_TYPE, itemToken);
                      event.dataTransfer.effectAllowed = "copy";
                    }}
                    onClick={() => insertMappingToken(itemToken)}
                  >
                    [{itemIndex}]
                  </span>
                  <span className="mapping-json-colon">: </span>
                  <span className={`mapping-json-value ${isNested ? "is-complex" : ""}`}>
                    {renderJsonValuePreview(item)}
                  </span>
                </div>
                {isNested ? renderJsonTree(sourceNodeId, item, itemPath, depth + 1) : null}
              </div>
            );
          })}
        </div>
      );
    }

    if (typeof value === "object") {
      return (
        <div className="mapping-json-tree">
          {Object.entries(value as Record<string, unknown>).map(([key, childValue]) => {
            const childPath = pathPrefix ? `${pathPrefix}.${key}` : key;
            const childToken = `{{${sourceNodeId}.${childPath}}}`;
            const isNested = childValue !== null && typeof childValue === "object";

            return (
              <div key={childPath}>
                <div className="mapping-json-line" style={{ paddingLeft: `${depth * 14}px` }}>
                  <span
                    className="mapping-json-key"
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData(MAPPING_TOKEN_DRAG_TYPE, childToken);
                      event.dataTransfer.effectAllowed = "copy";
                    }}
                    onClick={() => insertMappingToken(childToken)}
                  >
                    "{key}"
                  </span>
                  <span className="mapping-json-colon">: </span>
                  <span className={`mapping-json-value ${isNested ? "is-complex" : ""}`}>
                    {renderJsonValuePreview(childValue)}
                  </span>
                </div>
                {isNested ? renderJsonTree(sourceNodeId, childValue, childPath, depth + 1) : null}
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="mapping-json-line" style={{ paddingLeft: `${depth * 14}px` }}>
        <span className="mapping-json-value">{renderJsonValuePreview(value)}</span>
      </div>
    );
  };

  const viewportAwareMaxHeight =
    typeof window !== "undefined"
      ? Math.max(0, Math.floor(window.innerHeight - position.y - 10))
      : undefined;

  return (
    <div
      className="node-options-popover"
      style={{
        top: position.y,
        left: position.x,
        maxHeight: viewportAwareMaxHeight ? `${viewportAwareMaxHeight}px` : undefined
      }}
      onWheel={(event) => event.stopPropagation()}
    >
      <header className="node-options-header">
        <h3>{node.data.title}</h3>
        <span>{node.data.kind}</span>
      </header>

      <div className="node-options-body">
      <div className="node-options-tabs" role="tablist" aria-label="Node options tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "config"}
          className={`node-options-tab ${activeTab === "config" ? "is-active" : ""}`}
          onClick={() => setActiveTab("config")}
        >
          Ayarlar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "error"}
          className={`node-options-tab ${activeTab === "error" ? "is-active" : ""}`}
          onClick={() => setActiveTab("error")}
        >
          Error
        </button>
      </div>

      {activeTab === "config" && node.data.kind === "integration" ? (
        <section className="node-options-section">
          <h4>Integration Setup</h4>
          <p>Pick integration, login, run endpoint, then bind external datasource.</p>

          <label className="code-node-label" htmlFor={`integration_picker_${node.id}`}>
            Integration
          </label>
          <div className="integration-picker" ref={integrationPickerRef} id={`integration_picker_${node.id}`}>
            <button
              type="button"
              className={`integration-picker-trigger ${isIntegrationPickerOpen ? "is-open" : ""}`}
              onClick={() => setIsIntegrationPickerOpen((currentState) => !currentState)}
            >
              <span className="integration-picker-value">
                {selectedIntegrationOption ? (
                  <>
                    <span
                      className="integration-option-icon"
                      style={{ backgroundColor: selectedIntegrationOption.color }}
                    >
                      {selectedIntegrationOption.icon}
                    </span>
                    <span className="integration-option-copy">
                      <span>{selectedIntegrationOption.label}</span>
                      <small>{selectedIntegrationOption.description}</small>
                    </span>
                  </>
                ) : (
                  <span className="integration-picker-placeholder">Select integration</span>
                )}
              </span>
              <span className="integration-picker-chevron" aria-hidden="true">
                {isIntegrationPickerOpen ? "▲" : "▼"}
              </span>
            </button>

            {isIntegrationPickerOpen ? (
              <div className="integration-picker-menu" role="listbox" aria-label="Integration options">
                {sortedIntegrationOptions.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    role="option"
                    aria-selected={selectedIntegrationKey === option.key}
                    className={`integration-option integration-picker-option ${
                      selectedIntegrationKey === option.key ? "is-active" : ""
                    }`}
                    onClick={() => {
                      onSelectIntegration(node.id, option.key);
                      setIsIntegrationPickerOpen(false);
                    }}
                  >
                    <span className="integration-option-icon" style={{ backgroundColor: option.color }}>
                      {option.icon}
                    </span>
                    <span className="integration-option-copy">
                      <span>{option.label}</span>
                      <small>{option.description}</small>
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {selectedIntegrationOption ? (
            <div className="integration-flow-block">
              <p className="integration-flow-title">Selected: {selectedIntegrationOption.label}</p>
              <p className="crm-template-mode-note">{selectedIntegrationOption.description}</p>

              {!isIntegrationLoggedIn ? (
                <button
                  type="button"
                  className="integration-flow-button"
                  onClick={() => onLoginIntegration(node.id)}
                  disabled={isIntegrationLoginPending}
                >
                  {isIntegrationLoginPending ? "Logging in..." : `Login to ${selectedIntegrationOption.label}`}
                </button>
              ) : (
                <span className="integration-login-badge">Login successful</span>
              )}

              {isIntegrationLoggedIn ? (
                <div className="integration-endpoint-list">
                  <h4>Endpoints</h4>
                  {integrationEndpoints.map((endpoint) => (
                    <button
                      key={endpoint.id}
                      type="button"
                      className={`integration-endpoint-option ${
                        selectedIntegrationEndpointId === endpoint.id ? "is-active" : ""
                      }`}
                      onClick={() => onRunIntegrationEndpoint(node.id, endpoint.id)}
                      disabled={isIntegrationEndpointRunning}
                    >
                      <span>{endpoint.label}</span>
                      <small>{endpoint.description}</small>
                    </button>
                  ))}
                </div>
              ) : null}

              {integrationPreview ? (
                <div className="integration-preview">
                  <h4>{integrationPreview.endpointLabel} response</h4>
                  <div className="integration-preview-table-wrap">
                    <table className="integration-preview-table">
                      <thead>
                        <tr>
                          {integrationPreview.fields.map((field) => (
                            <th key={field.key}>{field.key}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {integrationPreview.rows.slice(0, 4).map((row, rowIndex) => (
                          <tr key={`preview_row_${rowIndex}`}>
                            {integrationPreview.fields.map((field) => (
                              <td key={`${rowIndex}_${field.key}`}>{String(row[field.key] ?? "")}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <h4>JSON Editor</h4>
                  <textarea
                    className="integration-json-editor"
                    value={jsonEditorValue}
                    onChange={(event) => setJsonEditorValue(event.target.value)}
                  />

                  <button
                    type="button"
                    className="integration-flow-button is-primary"
                    onClick={() => onOpenExternalDatasourceMapping(node.id)}
                  >
                    External datasource olarak bagla
                  </button>
                </div>
              ) : null}

              {connectedExternalDatasourceName ? (
                <div className="integration-connected-chip">
                  <span>Connected: {connectedExternalDatasourceName}</span>
                  <button type="button" onClick={onOpenExternalDatasourceMenu}>
                    External datasource menu
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {activeTab === "config" && node.data.kind === "crm" ? (
        <section className="node-options-section">
          <h4>Docyrus API Setup</h4>
          <p>Pick Docyrus API resource first. Datasource is for record read/write, template is for render/send flows.</p>

          <div className="crm-resource-toggle">
            <button
              type="button"
              className={selectedCrmResourceType === "datasource" ? "is-active" : ""}
              onClick={() => {
                onSetCrmResourceType(node.id, "datasource");
                setOpenCrmStep(selectedCrmTenantId ? "app" : "tenant");
              }}
            >
              Datasource
            </button>
            <button
              type="button"
              className={selectedCrmResourceType === "template" ? "is-active" : ""}
              onClick={() => {
                onSetCrmResourceType(node.id, "template");
                setOpenCrmStep(selectedCrmTenantId ? "template" : "tenant");
              }}
            >
              Template
            </button>
          </div>

          {selectedCrmResourceType === "datasource" ? (
            <div className="crm-operation-toggle">
              <button
                type="button"
                className={crmOperation === "read" ? "is-active" : ""}
                onClick={() => onSetCrmOperation(node.id, "read")}
              >
                Read
              </button>
              <button
                type="button"
                className={crmOperation === "write" ? "is-active" : ""}
                onClick={() => onSetCrmOperation(node.id, "write")}
              >
                Write
              </button>
            </div>
          ) : (
            <p className="crm-template-mode-note">
              Template mode maps upstream values into template variables.
            </p>
          )}

          <div className="crm-step">
            <button
              type="button"
              className={`crm-step-toggle ${openCrmStep === "tenant" ? "is-open" : ""}`}
              onClick={() => setOpenCrmStep("tenant")}
            >
              <span className="crm-step-name">1. Tenant</span>
              <span className="crm-step-value">
                {selectedTenantOption ? selectedTenantOption.name : "Select tenant"}
              </span>
            </button>
            {openCrmStep === "tenant" ? (
              <div className="crm-step-list">
                {tenantOptions.map((tenant) => (
                  <button
                    key={tenant.id}
                    type="button"
                    className={`crm-option ${selectedCrmTenantId === tenant.id ? "is-active" : ""}`}
                    onClick={() => {
                      onSelectCrmTenant(node.id, tenant.id);
                      setOpenCrmStep(selectedCrmResourceType === "template" ? "template" : "app");
                    }}
                  >
                    <span className="crm-option-title">{tenant.name}</span>
                    <span className="crm-option-meta">{tenant.slug}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {selectedCrmTenantId && selectedCrmResourceType === "datasource" ? (
            <div className="crm-step">
              <button
                type="button"
                className={`crm-step-toggle ${openCrmStep === "app" ? "is-open" : ""}`}
                onClick={() => setOpenCrmStep("app")}
              >
                <span className="crm-step-name">2. App</span>
                <span className="crm-step-value">
                  {selectedAppOption ? selectedAppOption.name : "Select app"}
                </span>
              </button>
              {openCrmStep === "app" ? (
                <div className="crm-step-list">
                  {crmAppOptions.map((appOption) => (
                    <button
                      key={appOption.id}
                      type="button"
                      className={`crm-option ${selectedCrmAppSlug === appOption.slug ? "is-active" : ""}`}
                      onClick={() => {
                        onSelectCrmApp(node.id, appOption.slug);
                        setOpenCrmStep("datasource");
                      }}
                    >
                      <span className="crm-option-title">{appOption.name}</span>
                      <span className="crm-option-meta">{appOption.slug}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {selectedCrmAppSlug && selectedCrmResourceType === "datasource" ? (
            <div className="crm-step">
              <button
                type="button"
                className={`crm-step-toggle ${openCrmStep === "datasource" ? "is-open" : ""}`}
                onClick={() => setOpenCrmStep("datasource")}
              >
                <span className="crm-step-name">3. Datasource</span>
                <span className="crm-step-value">
                  {selectedDataSourceOption ? selectedDataSourceOption.name : "Select datasource"}
                </span>
              </button>
              {openCrmStep === "datasource" ? (
                <div className="crm-step-list crm-datasource-list">
                  {crmDataSourceOptions.map((dataSourceOption) => (
                    <button
                      key={dataSourceOption.dataSourceId}
                      type="button"
                      className={`crm-option ${
                        selectedCrmDataSourceId === dataSourceOption.dataSourceId ? "is-active" : ""
                      }`}
                      onClick={() => {
                        onSelectCrmDataSource(node.id, dataSourceOption.dataSourceId);
                        setOpenCrmStep("fields");
                      }}
                    >
                      <span className="crm-option-title">{dataSourceOption.name}</span>
                      <span className="crm-option-meta">{dataSourceOption.dataSourceSlug}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {selectedCrmTenantId && selectedCrmResourceType === "template" ? (
            <div className="crm-step">
              <button
                type="button"
                className={`crm-step-toggle ${openCrmStep === "template" ? "is-open" : ""}`}
                onClick={() => setOpenCrmStep("template")}
              >
                <span className="crm-step-name">2. Template</span>
                <span className="crm-step-value">
                  {selectedTemplateOption ? selectedTemplateOption.name : "Select template"}
                </span>
              </button>
              {openCrmStep === "template" ? (
                <div className="crm-step-list crm-datasource-list">
                  {crmTemplateOptions.length > 0 ? (
                    crmTemplateOptions.map((templateOption) => (
                      <button
                        key={templateOption.templateId}
                        type="button"
                        className={`crm-option ${
                          selectedCrmTemplateId === templateOption.templateId ? "is-active" : ""
                        }`}
                        onClick={() => {
                          onSelectCrmTemplate(node.id, templateOption.templateId);
                          setOpenCrmStep("fields");
                        }}
                      >
                        <span className="crm-option-title">{templateOption.name}</span>
                        <span className="crm-option-meta">
                          {templateOption.templateType} • {templateOption.slug}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="inspector-empty-result">No templates in selected tenant.</p>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {(selectedCrmResourceType === "template" ? selectedCrmTemplateId : selectedCrmDataSourceId) ? (
            <div className="crm-step">
              <button
                type="button"
                className={`crm-step-toggle ${openCrmStep === "fields" ? "is-open" : ""}`}
                onClick={() => setOpenCrmStep("fields")}
              >
                <span className="crm-step-name">
                  {selectedCrmResourceType === "template" ? "3. Variables" : "4. Fields"}
                </span>
                <span className="crm-step-value">
                  {selectedCrmResourceType === "template"
                    ? `${crmTemplateVariables.length} variables`
                    : `${crmFieldOptions.length} ${crmOperation === "write" ? "target fields" : "fields"}`}
                </span>
              </button>
              {openCrmStep === "fields" ? (
                <>
                  <p className="crm-fields-mode-note">
                    {selectedCrmResourceType === "template"
                      ? "Template variables are auto generated as Node Inputs. Map upstream values or type literals."
                      : crmOperation === "write"
                        ? "These are target columns for write operation. Map upstream values to these inputs."
                        : "These are readable fields for Docyrus API fetch operation."}
                  </p>
                  {selectedCrmResourceType === "template" && selectedTemplateOption?.description ? (
                    <p className="crm-template-helper">{selectedTemplateOption.description}</p>
                  ) : null}
                  <div className="crm-field-list">
                    {crmFieldOptions.map((fieldOption) => (
                      <div key={`${fieldOption.slug}_${fieldOption.label}`} className="crm-field-item">
                        <span className="crm-field-title">{fieldOption.label}</span>
                        <span className="crm-field-meta">
                          {fieldOption.slug} ({fieldOption.type})
                        </span>
                      </div>
                    ))}
                  </div>

                  {selectedCrmResourceType === "datasource" &&
                  crmOperation === "read" &&
                  isSelectedCrmDatasourceExternal ? (
                    <div className="crm-live-preview">
                      <p className="crm-live-preview-title">
                        {crmExternalLoading ? "Refreshing live data..." : "Live external datasource data"}
                      </p>
                      {!crmExternalLoading && crmExternalRows.length > 0 ? (
                        <div className="integration-preview-table-wrap">
                          <table className="integration-preview-table">
                            <thead>
                              <tr>
                                {Object.keys(crmExternalRows[0]).map((column) => (
                                  <th key={column}>{column}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {crmExternalRows.slice(0, 4).map((row, rowIndex) => (
                                <tr key={`crm_live_row_${rowIndex}`}>
                                  {Object.keys(crmExternalRows[0]).map((column) => (
                                    <td key={`${rowIndex}_${column}`}>{String(row[column] ?? "")}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {activeTab === "config" && node.data.kind === "code" ? (
        <section className="node-options-section">
          <h4>Code Execution</h4>
          <p>Write small JS transformer code. AI can generate starter code from your prompt.</p>

          <label className="code-node-label" htmlFor={`code_prompt_${node.id}`}>
            AI Prompt
          </label>
          <textarea
            id={`code_prompt_${node.id}`}
            className="code-node-prompt"
            placeholder="Ornek: source alanindaki tum string degerleri buyuk harfe cevir"
            value={codePrompt}
            onChange={(event) => onChangeCodePrompt(node.id, event.target.value)}
          />
          <div className="code-node-actions">
            <button
              type="button"
              className="integration-flow-button is-primary"
              onClick={() => onGenerateCodeWithAi(node.id, codePrompt)}
              disabled={isCodeAiGenerating}
            >
              {isCodeAiGenerating ? "AI writing..." : "AI ile kod yaz"}
            </button>
            <span className="code-node-tip">Small transformer scripts only.</span>
          </div>

          <label className="code-node-label" htmlFor={`code_script_${node.id}`}>
            JS Script
          </label>
          <textarea
            id={`code_script_${node.id}`}
            className="code-node-editor"
            value={codeScript}
            onChange={(event) => onChangeCodeScript(node.id, event.target.value)}
            spellCheck={false}
          />
          <p className="code-node-tip">Expected: return object/value. Available vars: input, context.</p>
        </section>
      ) : null}

      {activeTab === "config" && node.data.kind === "ai" ? (
        <section className="node-options-section">
          <h4>AI Node</h4>
          <p>Select a model, define system prompt and schema-constrained JSON output.</p>

          <label className="code-node-label" htmlFor={`ai_model_${node.id}`}>
            Model
          </label>
          <select
            id={`ai_model_${node.id}`}
            className="ai-node-select"
            value={aiModel}
            onChange={(event) => onChangeAiModel(node.id, event.target.value)}
          >
            {AI_MODEL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <div className="ai-node-label-row">
            <label className="code-node-label" htmlFor={`ai_system_prompt_${node.id}`}>
              System Prompt
            </label>
            <button
              type="button"
              className="ai-node-token-button"
              onClick={(event) =>
                openBundlePopupForField(
                  AI_SYSTEM_PROMPT_TARGET,
                  event.currentTarget as HTMLButtonElement
                )
              }
            >
              Bundle'dan ekle
            </button>
          </div>
          <textarea
            id={`ai_system_prompt_${node.id}`}
            className="code-node-prompt"
            placeholder="Model behavior instructions..."
            value={aiSystemPrompt}
            onChange={(event) => onChangeAiSystemPrompt(node.id, event.target.value)}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDrop={(event) => {
              event.preventDefault();
              const token = event.dataTransfer.getData(MAPPING_TOKEN_DRAG_TYPE);
              if (!token) {
                return;
              }

              const currentSystemPrompt =
                typeof node.data.aiSystemPrompt === "string" ? node.data.aiSystemPrompt : "";
              const separator =
                currentSystemPrompt.length === 0 || currentSystemPrompt.endsWith("\n") ? "" : "\n";
              onChangeAiSystemPrompt(node.id, `${currentSystemPrompt}${separator}${token}`);
            }}
          />

          <label className="code-node-label" htmlFor={`ai_output_schema_${node.id}`}>
            Output Schema (JSON Schema)
          </label>
          <textarea
            id={`ai_output_schema_${node.id}`}
            className="code-node-editor ai-node-schema-editor"
            value={aiOutputSchema}
            onChange={(event) => onChangeAiOutputSchema(node.id, event.target.value)}
            spellCheck={false}
          />

          <label className="code-node-label" htmlFor={`ai_temperature_${node.id}`}>
            Temperature ({aiTemperature.toFixed(2)})
          </label>
          <input
            id={`ai_temperature_${node.id}`}
            className="ai-node-range"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={aiTemperature}
            onChange={(event) => onChangeAiTemperature(node.id, Number(event.target.value))}
          />
          <p className="code-node-tip">Node Inputs uzerinden `prompt` ve `context` mapleyebilirsin.</p>
        </section>
      ) : null}

      {activeTab === "config" && node.data.kind === "wait" ? (
        <section className="node-options-section">
          <h4>Wait Node</h4>
          <p>Pause the flow and continue from this node after time, condition, or event.</p>

          <label className="code-node-label" htmlFor={`wait_mode_${node.id}`}>
            Wait Mode
          </label>
          <select
            id={`wait_mode_${node.id}`}
            className="ai-node-select"
            value={waitMode}
            onChange={(event) => onChangeWaitMode(node.id, event.target.value as WaitNodeMode)}
          >
            <option value="duration">Duration</option>
            <option value="condition">Condition not met, wait, then continue</option>
            <option value="event">Wait for event</option>
          </select>

          {waitMode === "duration" ? (
            <div className="wait-node-grid">
              <div>
                <label className="code-node-label" htmlFor={`wait_duration_value_${node.id}`}>
                  Duration Value
                </label>
                <input
                  id={`wait_duration_value_${node.id}`}
                  className="automation-trigger-input"
                  type="number"
                  min={1}
                  max={365}
                  value={waitDurationValue}
                  onChange={(event) =>
                    onChangeWaitDurationValue(node.id, Number(event.target.value))
                  }
                />
              </div>
              <div>
                <label className="code-node-label" htmlFor={`wait_duration_unit_${node.id}`}>
                  Unit
                </label>
                <select
                  id={`wait_duration_unit_${node.id}`}
                  className="automation-trigger-input"
                  value={waitDurationUnit}
                  onChange={(event) =>
                    onChangeWaitDurationUnit(node.id, event.target.value as WaitDurationUnit)
                  }
                >
                  <option value="seconds">Seconds</option>
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </div>
            </div>
          ) : null}

          {waitMode === "condition" ? (
            <>
              <label className="code-node-label" htmlFor={`wait_condition_operator_${node.id}`}>
                Condition Operator
              </label>
              <select
                id={`wait_condition_operator_${node.id}`}
                className="ai-node-select"
                value={waitConditionOperator}
                onChange={(event) =>
                  onChangeWaitConditionOperator(
                    node.id,
                    event.target.value as WaitConditionOperator
                  )
                }
              >
                <option value="equals">equals</option>
                <option value="not_equals">not equals</option>
                <option value="contains">contains</option>
                <option value="exists">exists</option>
                <option value="gt">greater than</option>
                <option value="lt">less than</option>
              </select>

              {waitConditionOperator !== "exists" ? (
                <>
                  <label className="code-node-label" htmlFor={`wait_expected_value_${node.id}`}>
                    Expected Value
                  </label>
                  <input
                    id={`wait_expected_value_${node.id}`}
                    className="automation-trigger-input"
                    type="text"
                    value={waitExpectedValue}
                    onChange={(event) => onChangeWaitExpectedValue(node.id, event.target.value)}
                  />
                </>
              ) : null}

              <p className="code-node-tip">
                Map the value to evaluate via Node Inputs `wait_value`. If condition is not met,
                flow waits then resumes from this node.
              </p>
            </>
          ) : null}

          {waitMode === "event" ? (
            <div className="wait-node-grid">
              <div>
                <label className="code-node-label" htmlFor={`wait_event_name_${node.id}`}>
                  Event Name
                </label>
                <input
                  id={`wait_event_name_${node.id}`}
                  className="automation-trigger-input"
                  type="text"
                  placeholder="external_approval"
                  value={waitEventName}
                  onChange={(event) => onChangeWaitEventName(node.id, event.target.value)}
                />
              </div>
              <div>
                <label className="code-node-label" htmlFor={`wait_event_timeout_${node.id}`}>
                  Timeout (sec)
                </label>
                <input
                  id={`wait_event_timeout_${node.id}`}
                  className="automation-trigger-input"
                  type="number"
                  min={10}
                  max={86400}
                  value={waitEventTimeoutSeconds}
                  onChange={(event) =>
                    onChangeWaitEventTimeoutSeconds(node.id, Number(event.target.value))
                  }
                />
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {activeTab === "config" && node.data.kind === "mdr_form_step" ? (
        <section className="node-options-section">
          <h4>MDR Form Step</h4>
          <p>Select which form step this node should render/submit.</p>

          <label className="code-node-label" htmlFor={`mdr_form_step_${node.id}`}>
            Form Step
          </label>
          <select
            id={`mdr_form_step_${node.id}`}
            className="ai-node-select"
            value={mdrFormStepId}
            onChange={(event) => {
              const selectedOption =
                mdrFormStepOptions.find((option) => option.id === event.target.value) ?? null;
              onChangeMdrFormStep(
                node.id,
                event.target.value,
                selectedOption?.name ?? ""
              );
            }}
          >
            <option value="">Select step</option>
            {mdrFormStepOptions.map((stepOption) => (
              <option key={stepOption.id} value={stepOption.id}>
                {stepOption.name}
              </option>
            ))}
          </select>
        </section>
      ) : null}

      {activeTab === "config" && node.data.kind === "mdr_form" ? (
        <section className="node-options-section">
          <h4>MDR Form</h4>
          <p>Select the form this node should expose to downstream approvals.</p>

          <label className="code-node-label" htmlFor={`mdr_form_${node.id}`}>
            Form
          </label>
          <select
            id={`mdr_form_${node.id}`}
            className="ai-node-select"
            value={mdrFormId}
            onChange={(event) => {
              const selectedOption =
                mdrFormOptions.find((option) => option.id === event.target.value) ?? null;
              onChangeMdrFormSelection(
                node.id,
                event.target.value,
                selectedOption?.name ?? "",
                selectedOption?.slug ?? ""
              );
            }}
          >
            <option value="">Select form</option>
            {mdrFormOptions.map((formOption) => (
              <option key={formOption.id} value={formOption.id}>
                {formOption.name}
              </option>
            ))}
          </select>

          <p className="code-node-tip">
            Use this node before MDR Approval so the selected form context flows visually through the graph.
          </p>
        </section>
      ) : null}

      {activeTab === "config" && node.data.kind === "mdr_approval" ? (
        <section className="node-options-section">
          <h4>MDR Approval</h4>
          <p>Configure routing assignees, decision mode, SLA and timeout behavior.</p>

          <label className="code-node-label" htmlFor={`mdr_approval_form_${node.id}`}>
            Form
          </label>
          <select
            id={`mdr_approval_form_${node.id}`}
            className="ai-node-select"
            value={mdrApprovalFormId}
            onChange={(event) => {
              const selectedOption =
                mdrFormOptions.find((option) => option.id === event.target.value) ?? null;
              onChangeMdrApprovalForm(
                node.id,
                event.target.value,
                selectedOption?.name ?? "",
                selectedOption?.slug ?? ""
              );
            }}
          >
            <option value="">Use upstream MDR Form node</option>
            {mdrFormOptions.map((formOption) => (
              <option key={formOption.id} value={formOption.id}>
                {formOption.name}
              </option>
            ))}
          </select>

          <label className="code-node-label" htmlFor={`mdr_approval_mode_${node.id}`}>
            Approval Mode
          </label>
          <select
            id={`mdr_approval_mode_${node.id}`}
            className="ai-node-select"
            value={mdrApprovalMode}
            onChange={(event) =>
              onChangeMdrApprovalMode(node.id, event.target.value as MdrApprovalMode)
            }
          >
            <option value="sequential">Sequential</option>
            <option value="parallel">Parallel</option>
          </select>

          <label className="code-node-label" htmlFor={`mdr_approval_assignee_mode_${node.id}`}>
            Assignee Mode
          </label>
          <select
            id={`mdr_approval_assignee_mode_${node.id}`}
            className="ai-node-select"
            value={mdrApprovalAssigneeMode}
            onChange={(event) =>
              onChangeMdrApprovalAssigneeMode(
                node.id,
                event.target.value as MdrApprovalAssigneeMode
              )
            }
          >
            <option value="role">Role</option>
            <option value="user">Person</option>
            <option value="mixed">Role + Person</option>
          </select>

          {mdrApprovalAssigneeMode !== "user" ? (
            <>
              <label className="code-node-label">Approver Roles</label>
              <div className="crm-step-list">
                {mdrRoleOptions.map((roleOption) => {
                  const isChecked = mdrApprovalRoles.includes(roleOption);
                  return (
                    <label key={roleOption} className="edge-filter-toggle">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(event) => {
                          const nextRoles = event.target.checked
                            ? [...mdrApprovalRoles, roleOption]
                            : mdrApprovalRoles.filter((role) => role !== roleOption);
                          onChangeMdrApprovalRoles(node.id, Array.from(new Set(nextRoles)));
                        }}
                      />
                      {roleOption}
                    </label>
                  );
                })}
              </div>
            </>
          ) : null}

          {mdrApprovalAssigneeMode !== "role" ? (
            <>
              <label className="code-node-label">Approver People</label>
              <div className="crm-step-list">
                {mdrApproverOptions.map((approverOption) => {
                  const isChecked = mdrApprovalUsers.includes(approverOption.id);
                  return (
                    <label key={approverOption.id} className="edge-filter-toggle">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(event) => {
                          const nextUserIds = event.target.checked
                            ? [...mdrApprovalUsers, approverOption.id]
                            : mdrApprovalUsers.filter((userId) => userId !== approverOption.id);
                          onChangeMdrApprovalUsers(node.id, Array.from(new Set(nextUserIds)));
                        }}
                      />
                      {approverOption.name} ({approverOption.role})
                    </label>
                  );
                })}
              </div>
            </>
          ) : null}

          <p className="code-node-tip">
            Use edge filters on `_decision` (`approved`, `rejected`, `revised`, `timeout`) to drive branching.
          </p>
          {mdrApprovalMode === "parallel" ? (
            <p className="code-node-tip">Parallel mode supports configurable minimum approvals.</p>
          ) : null}

          {mdrApprovalMode === "parallel" ? (
            <>
              <label className="code-node-label" htmlFor={`mdr_approval_min_${node.id}`}>
                Min Approvals
              </label>
              <input
                id={`mdr_approval_min_${node.id}`}
                className="automation-trigger-input"
                type="number"
                min={1}
                max={20}
                value={mdrApprovalMinApprovals}
                onChange={(event) =>
                  onChangeMdrApprovalMinApprovals(node.id, Number(event.target.value))
                }
              />
            </>
          ) : null}

          <label className="code-node-label" htmlFor={`mdr_approval_sla_${node.id}`}>
            SLA (minutes)
          </label>
          <input
            id={`mdr_approval_sla_${node.id}`}
            className="automation-trigger-input"
            type="number"
            min={1}
            max={10080}
            value={mdrApprovalSlaMinutes}
            onChange={(event) =>
              onChangeMdrApprovalSlaMinutes(node.id, Number(event.target.value))
            }
          />

          <label className="code-node-label" htmlFor={`mdr_approval_timeout_action_${node.id}`}>
            Timeout Action
          </label>
          <select
            id={`mdr_approval_timeout_action_${node.id}`}
            className="ai-node-select"
            value={mdrApprovalTimeoutAction}
            onChange={(event) =>
              onChangeMdrApprovalTimeoutAction(
                node.id,
                event.target.value as MdrApprovalTimeoutAction
              )
            }
          >
            <option value="continue_with_warning">Continue with warning</option>
            <option value="escalate">Escalate</option>
            <option value="auto_reject">Auto reject</option>
          </select>
        </section>
      ) : null}

      {activeTab === "config" && node.data.kind === "mdr_notification" ? (
        <section className="node-options-section">
          <h4>MDR Notification</h4>
          <p>Select delivery channels for approval/request notifications.</p>

          <div className="crm-step-list">
            {(["push", "email", "integration"] as MdrNotificationChannel[]).map((channelOption) => {
              const isChecked = mdrNotificationChannels.includes(channelOption);
              return (
                <label key={channelOption} className="edge-filter-toggle">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(event) => {
                      const nextChannels = event.target.checked
                        ? [...mdrNotificationChannels, channelOption]
                        : mdrNotificationChannels.filter((channel) => channel !== channelOption);
                      onChangeMdrNotificationChannels(
                        node.id,
                        Array.from(new Set(nextChannels)) as MdrNotificationChannel[]
                      );
                    }}
                  />
                  {channelOption}
                </label>
              );
            })}
          </div>
        </section>
      ) : null}

      {activeTab === "error" ? (
        <section className="node-options-section">
          <h4>Error Handling</h4>
          <p>Node fail oldugunda uygulanacak politika, retry ve fallback ayarlarini belirle.</p>

          <div className="error-config-grid">
            <label className="error-config-label" htmlFor={`error_policy_${node.id}`}>
              On Error
            </label>
            <select
              id={`error_policy_${node.id}`}
              className="error-config-select"
              value={nodeErrorPolicy}
              onChange={(event) =>
                onChangeNodeErrorPolicy(node.id, event.target.value as NodeErrorPolicy)
              }
            >
              <option value="stop">Stop automation</option>
              <option value="continue">Continue with error JSON</option>
              <option value="fallback">Continue with fallback JSON</option>
            </select>

            <label className="error-config-label" htmlFor={`error_retries_${node.id}`}>
              Retries
            </label>
            <input
              id={`error_retries_${node.id}`}
              type="number"
              min={0}
              max={5}
              className="error-config-input"
              value={nodeMaxRetries}
              onChange={(event) =>
                onChangeNodeMaxRetries(node.id, Number(event.target.value))
              }
            />

            <label className="error-config-label" htmlFor={`error_delay_${node.id}`}>
              Retry Delay (ms)
            </label>
            <input
              id={`error_delay_${node.id}`}
              type="number"
              min={100}
              max={10000}
              step={50}
              className="error-config-input"
              value={nodeRetryDelay}
              onChange={(event) =>
                onChangeNodeRetryDelay(node.id, Number(event.target.value))
              }
            />
          </div>

          {nodeErrorPolicy === "fallback" ? (
            <>
              <label className="error-config-label" htmlFor={`error_fallback_${node.id}`}>
                Fallback Output JSON
              </label>
              <textarea
                id={`error_fallback_${node.id}`}
                className="error-config-fallback"
                value={nodeFallbackOutput}
                onChange={(event) => onChangeNodeFallbackOutput(node.id, event.target.value)}
              />
            </>
          ) : null}

          {nodeLastErrorMessage ? (
            <p className="error-config-last-message">
              Last error: <strong>{nodeLastErrorMessage}</strong>
            </p>
          ) : null}
        </section>
      ) : null}

      {activeTab === "config" ? (
        <section className="node-options-section">
        <h4>Node Inputs</h4>
        <p>Input alanina tikla. Bundle popup acilir ve JSON key alanini surukleyip birakirsin.</p>

        <div className="mapping-playground">
          <div className="mapping-target-list">
            {nodeInputFields.map((fieldOption) => {
              const assignedToken = mappingAssignments[fieldOption.key];
              const isActive = activeInputFieldKey === fieldOption.key;

              return (
                <div
                  key={fieldOption.key}
                  className={`mapping-target-item ${assignedToken ? "is-filled" : ""} ${
                    isActive ? "is-active" : ""
                  }`}
                  onClick={(event) =>
                    openBundlePopupForField(fieldOption.key, event.currentTarget as HTMLDivElement)
                  }
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "copy";
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const token = event.dataTransfer.getData(MAPPING_TOKEN_DRAG_TYPE);
                    if (!token) {
                      return;
                    }

                    onAssignMappingField(fieldOption.key, token);
                  }}
                >
                  <div className="mapping-target-head">
                    <span>{fieldOption.label}</span>
                    <small>{fieldOption.hint}</small>
                  </div>

                  <div className="mapping-target-value-row">
                    <input
                      className="mapping-target-input"
                      value={assignedToken ?? ""}
                      placeholder="Tikla ve bundle popup'tan key sec"
                      onFocus={(event) =>
                        openBundlePopupForField(fieldOption.key, event.currentTarget as HTMLInputElement)
                      }
                      onClick={(event) =>
                        openBundlePopupForField(fieldOption.key, event.currentTarget as HTMLInputElement)
                      }
                      onChange={(event) => onAssignMappingField(fieldOption.key, event.target.value)}
                    />
                    {assignedToken ? (
                      <button
                        type="button"
                        className="mapping-target-clear"
                        onClick={(event) => {
                          event.stopPropagation();
                          onClearMappingField(fieldOption.key);
                        }}
                      >
                        Temizle
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        </section>
      ) : null}
      </div>

      {bundlePopupState ? (
        <div
          className="mapping-bundle-popup"
          style={{ top: bundlePopupState.y, left: bundlePopupState.x }}
          ref={bundlePopupRef}
        >
          <div className="mapping-bundle-popup-header">
            <h5>Upstream Bundles</h5>
            <button type="button" onClick={() => setBundlePopupState(null)}>
              Kapat
            </button>
          </div>
          <p className="mapping-bundle-popup-subtitle">
            Target input:{" "}
            <strong>
              {bundlePopupState.fieldKey === AI_SYSTEM_PROMPT_TARGET
                ? "System Prompt"
                : activeInputField?.label ?? bundlePopupState.fieldKey}
            </strong>
          </p>
          <input
            type="text"
            className="mapping-source-search"
            placeholder="Search bundle/key"
            value={bundleSearchTerm}
            onChange={(event) => setBundleSearchTerm(event.target.value)}
          />

          <div className="mapping-bundle-popup-body">
            {filteredBundleSources.length > 0 ? (
              filteredBundleSources.map((sourceNode) => {
                const isExpanded = expandedSourceNodeIds.includes(sourceNode.nodeId);

                return (
                  <article className="mapping-source-card" key={sourceNode.nodeId}>
                    <button
                      type="button"
                      className={`mapping-source-toggle ${isExpanded ? "is-open" : ""}`}
                      onClick={() => toggleSourceNode(sourceNode.nodeId)}
                    >
                      <span>{sourceNode.nodeTitle}</span>
                      <small>{sourceNode.nodeKind}</small>
                    </button>

                    {isExpanded ? (
                      <div className="mapping-source-body">
                        {renderJsonTree(sourceNode.nodeId, sourceNode.parsedJson)}
                      </div>
                    ) : null}
                  </article>
                );
              })
            ) : (
              <p className="inspector-empty-result">No upstream JSON key found for this search.</p>
            )}
          </div>
          <p className="mapping-bundle-popup-tip">JSON key uzerine tikla veya surukle {"->"} input</p>
        </div>
      ) : null}
    </div>
  );
}
