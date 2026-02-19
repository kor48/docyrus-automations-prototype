import { buildExecutionOrder } from "../../editor/model/runOrder";
import type { WorkflowNode } from "../../editor/model/types";
import type {
  MdrApprovalMode,
  MdrApprovalTimeoutAction,
  MdrFlowDefinition,
  MdrFormStep,
  MdrLogEvent,
  MdrNotificationChannel,
  MdrRunInstance,
  MdrRuleOperator,
  MdrStepState,
  ResolvedMdrFieldView,
  SimulateMdrRunOptions
} from "./types";

function buildId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function parseLiteral(raw: string): unknown {
  const trimmed = raw.trim();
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

  return raw;
}

function readPath(record: Record<string, unknown>, path: string): unknown {
  const trimmed = path.trim();
  if (!trimmed) {
    return record;
  }

  return trimmed.split(".").reduce<unknown>((acc, segment) => {
    if (!segment) {
      return acc;
    }
    if (!acc || typeof acc !== "object") {
      return undefined;
    }

    return (acc as Record<string, unknown>)[segment];
  }, record);
}

function evaluateRule(operator: MdrRuleOperator, actual: unknown, expectedRaw: string): boolean {
  if (operator === "exists") {
    if (actual === null || actual === undefined) {
      return false;
    }
    if (typeof actual === "string") {
      return actual.trim().length > 0;
    }
    if (Array.isArray(actual)) {
      return actual.length > 0;
    }
    if (typeof actual === "object") {
      return Object.keys(actual as Record<string, unknown>).length > 0;
    }

    return true;
  }

  const expected = parseLiteral(expectedRaw);
  if (operator === "equals") {
    return actual === expected;
  }
  if (operator === "not_equals") {
    return actual !== expected;
  }
  if (operator === "contains") {
    return String(actual ?? "")
      .toLowerCase()
      .includes(String(expected ?? "").toLowerCase());
  }
  if (operator === "starts_with") {
    return String(actual ?? "")
      .toLowerCase()
      .startsWith(String(expected ?? "").toLowerCase());
  }
  if (operator === "ends_with") {
    return String(actual ?? "")
      .toLowerCase()
      .endsWith(String(expected ?? "").toLowerCase());
  }

  const actualNumber = Number(actual);
  const expectedNumber = Number(expected);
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

function normalizeMdrApprovalMode(value: unknown): MdrApprovalMode {
  return value === "parallel" ? "parallel" : "sequential";
}

function normalizeMdrApprovalTimeoutAction(value: unknown): MdrApprovalTimeoutAction {
  if (value === "escalate" || value === "auto_reject") {
    return value;
  }

  return "continue_with_warning";
}

function normalizeNotificationChannels(value: unknown): MdrNotificationChannel[] {
  if (!Array.isArray(value)) {
    return ["push"];
  }

  const normalized = value.filter(
    (item): item is MdrNotificationChannel =>
      item === "push" || item === "email" || item === "integration"
  );

  return normalized.length > 0 ? normalized : ["push"];
}

function createEvent(
  eventType: string,
  message: string,
  options?: Partial<Omit<MdrLogEvent, "id" | "at" | "type" | "message">>
): MdrLogEvent {
  return {
    id: buildId("mdr_event"),
    at: new Date().toISOString(),
    type: eventType,
    message,
    nodeId: options?.nodeId,
    stepId: options?.stepId,
    channel: options?.channel,
    payload: options?.payload
  };
}

function startStepState(node: WorkflowNode): MdrStepState {
  return {
    stepId: node.id,
    nodeId: node.id,
    stepName: node.data.title,
    status: "running",
    startedAt: new Date().toISOString(),
    detail: `${node.data.kind} running`
  };
}

function closeStepState(
  state: MdrStepState,
  status: MdrStepState["status"],
  detail?: string
): MdrStepState {
  return {
    ...state,
    status,
    detail: detail ?? state.detail,
    endedAt: new Date().toISOString()
  };
}

export function evaluateFormStepView(
  step: MdrFormStep,
  actorRole: string,
  input: Record<string, unknown>
): ResolvedMdrFieldView[] {
  const baseFields: ResolvedMdrFieldView[] = step.fields.map((field) => ({
    id: field.id,
    key: field.key,
    label: field.label,
    type: field.type,
    sourceKind: field.sourceKind,
    sourceRef: field.sourceRef,
    required: field.required,
    readonly: field.readonly,
    defaultValue: field.defaultValue,
    visible: true,
    staticTableColumns: field.staticTableColumns,
    staticTableRows: field.staticTableRows
  }));

  if (step.allowedRoles.length > 0 && !step.allowedRoles.includes(actorRole)) {
    return baseFields.map((field) => ({ ...field, visible: false }));
  }

  const byKey = new Map(baseFields.map((field) => [field.key, field]));

  step.rules.forEach((rule) => {
    if (rule.roles && rule.roles.length > 0 && !rule.roles.includes(actorRole)) {
      return;
    }

    const actual = readPath(input, rule.whenPath);
    if (!evaluateRule(rule.operator, actual, rule.value)) {
      return;
    }

    const targetField = byKey.get(rule.targetFieldKey);
    if (!targetField) {
      return;
    }

    if (rule.action === "show") {
      targetField.visible = true;
    } else if (rule.action === "hide") {
      targetField.visible = false;
    } else if (rule.action === "require") {
      targetField.required = true;
    } else if (rule.action === "readonly") {
      targetField.readonly = true;
    }
  });

  return baseFields;
}

function findStepForNode(flow: MdrFlowDefinition, nodeIdOrStepId: string): MdrFormStep | null {
  const stepById = flow.formSteps.find((step) => step.id === nodeIdOrStepId);
  if (stepById) {
    return stepById;
  }

  return flow.formSteps[0] ?? null;
}

export function simulateMdrRun(
  flow: MdrFlowDefinition,
  options?: SimulateMdrRunOptions
): MdrRunInstance {
  const actorRole = options?.actorRole ?? "Requester";
  const runInput = options?.input ?? {};
  const instanceId = buildId("mdr_run");
  const events: MdrLogEvent[] = [];
  const stepStates: MdrStepState[] = [];

  events.push(
    createEvent("instance_started", "MDR run started", {
      payload: {
        mdrId: flow.id,
        actorRole
      }
    })
  );

  const executionOrder = buildExecutionOrder(flow.graph.nodes, flow.graph.edges);
  const nodeById = new Map(flow.graph.nodes.map((node) => [node.id, node]));

  executionOrder.forEach((nodeId) => {
    const node = nodeById.get(nodeId);
    if (!node) {
      return;
    }

    let stepState = startStepState(node);
    events.push(
      createEvent("step_entered", `${node.data.title} entered`, {
        nodeId: node.id,
        stepId: node.id
      })
    );

    if (node.data.kind === "mdr_form_step") {
      const step = findStepForNode(flow, (node.data.mdrFormStepId as string) || "");
      if (step) {
        const fields = evaluateFormStepView(step, actorRole, runInput);
        events.push(
          createEvent("form_submitted", `Form step ${step.name} submitted`, {
            nodeId: node.id,
            stepId: step.id,
            payload: {
              actorRole,
              visibleFields: fields.filter((field) => field.visible).map((field) => field.key)
            }
          })
        );
        stepState = closeStepState(stepState, "approved", `${step.name} submitted`);
      } else {
        stepState = closeStepState(stepState, "failed", "No form step configured");
      }
    } else if (node.data.kind === "mdr_approval") {
      const mode = normalizeMdrApprovalMode(node.data.mdrApprovalMode);
      const roles = Array.isArray(node.data.mdrApprovalRoles)
        ? node.data.mdrApprovalRoles.filter(
            (role): role is string => typeof role === "string" && role.trim().length > 0
          )
        : [];
      const minApprovals =
        typeof node.data.mdrApprovalMinApprovals === "number" &&
        Number.isFinite(node.data.mdrApprovalMinApprovals)
          ? Math.max(1, Math.round(node.data.mdrApprovalMinApprovals))
          : 1;
      const timeoutAction = normalizeMdrApprovalTimeoutAction(node.data.mdrApprovalTimeoutAction);
      const slaMinutes =
        typeof node.data.mdrApprovalSlaMinutes === "number" && Number.isFinite(node.data.mdrApprovalSlaMinutes)
          ? Math.max(1, Math.round(node.data.mdrApprovalSlaMinutes))
          : 60;

      events.push(
        createEvent("approval_requested", "Approval request dispatched", {
          nodeId: node.id,
          stepId: node.id,
          payload: {
            mode,
            roles,
            minApprovals,
            slaMinutes
          }
        })
      );

      if (slaMinutes > 0) {
        events.push(
          createEvent("wait_started", `Waiting for approvals (SLA ${slaMinutes}m)`, {
            nodeId: node.id,
            stepId: node.id
          })
        );
      }

      const approverRoles = roles.length > 0 ? roles : ["Team Lead"];
      const approvedRoles =
        mode === "parallel"
          ? approverRoles.slice(0, Math.max(1, Math.min(minApprovals, approverRoles.length)))
          : approverRoles;

      approvedRoles.forEach((role) => {
        events.push(
          createEvent("approval_decision", `${role} approved`, {
            nodeId: node.id,
            stepId: node.id,
            payload: {
              role,
              decision: "approved"
            }
          })
        );
      });

      if (slaMinutes > 0) {
        events.push(
          createEvent("wait_resumed", "Approval wait resolved", {
            nodeId: node.id,
            stepId: node.id,
            payload: {
              timeoutAction
            }
          })
        );
      }

      stepState = closeStepState(
        stepState,
        "approved",
        `${mode} approval completed`
      );
    } else if (node.data.kind === "mdr_notification") {
      const channels = normalizeNotificationChannels(node.data.mdrNotificationChannels);
      channels.forEach((channel, index) => {
        const deliverySuccess = channel !== "integration" || index % 2 === 0;
        events.push(
          createEvent(
            deliverySuccess ? "notification_sent" : "notification_failed",
            deliverySuccess ? `${channel} delivered` : `${channel} delivery failed`,
            {
              nodeId: node.id,
              stepId: node.id,
              channel,
              payload: {
                channel,
                status: deliverySuccess ? "sent" : "failed"
              }
            }
          )
        );
      });

      stepState = closeStepState(stepState, "approved", "Notifications processed");
    } else if (node.data.kind === "wait") {
      events.push(
        createEvent("wait_started", "Wait node paused workflow", {
          nodeId: node.id,
          stepId: node.id
        })
      );
      events.push(
        createEvent("wait_resumed", "Wait node resumed workflow", {
          nodeId: node.id,
          stepId: node.id
        })
      );
      stepState = closeStepState(stepState, "waiting", "Paused and resumed");
    } else {
      stepState = closeStepState(stepState, "approved", `${node.data.kind} completed`);
    }

    stepStates.push(stepState);
  });

  const instanceStatus = stepStates.some((stepState) => stepState.status === "failed")
    ? "failed"
    : "completed";

  events.push(
    createEvent(
      instanceStatus === "completed" ? "instance_completed" : "instance_failed",
      instanceStatus === "completed" ? "MDR run completed" : "MDR run failed",
      {
        payload: {
          mdrId: flow.id,
          status: instanceStatus
        }
      }
    )
  );

  return {
    id: instanceId,
    mdrId: flow.id,
    status: instanceStatus,
    startedAt: events[0].at,
    endedAt: new Date().toISOString(),
    stepStates,
    events
  };
}
