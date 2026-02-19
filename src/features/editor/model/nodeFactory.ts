import type {
  FlowPosition,
  MdrApprovalAssigneeMode,
  MdrNotificationChannel,
  NodeTemplate,
  WorkflowNode
} from "./types";

let nodeCounter = 0;

function createNodeId() {
  nodeCounter += 1;
  return `node_${Date.now().toString(36)}_${nodeCounter}`;
}

export function createNodeFromTemplate(
  template: NodeTemplate,
  position: FlowPosition
): WorkflowNode {
  const defaultRetryCount =
    template.kind === "integration" ||
    template.kind === "http" ||
    template.kind === "code" ||
    template.kind === "ai"
      ? 1
      : 0;
  const defaultErrorConfig = {
    errorPolicy: "stop" as const,
    maxRetries: defaultRetryCount,
    retryDelayMs: 450,
    fallbackOutputJson: "{\n  \"handled\": true\n}"
  };
  const crmDefaults =
    template.kind === "crm"
      ? {
          crmOperation: "read" as const,
          crmResourceType: "datasource" as const
        }
      : {};
  const codeDefaults =
    template.kind === "code"
      ? {
          codePrompt: "",
          codeScript:
            "// input: mapped values from Node Inputs\n" +
            "// context: { nodeId, nodeTitle, upstreamNodeIds, upstream, now }\n" +
            "const base = input?.input ?? input ?? {};\n" +
            "return {\n" +
            "  ...base,\n" +
            "  transformed: true\n" +
            "};"
        }
      : {};
  const aiDefaults =
    template.kind === "ai"
      ? {
          aiModel: "gpt-4.1-mini",
          aiSystemPrompt: "You are a concise automation assistant. Return valid JSON output.",
          aiOutputSchema:
            "{\n" +
            "  \"type\": \"object\",\n" +
            "  \"properties\": {\n" +
            "    \"summary\": { \"type\": \"string\" },\n" +
            "    \"confidence\": { \"type\": \"number\" }\n" +
            "  },\n" +
            "  \"required\": [\"summary\"]\n" +
            "}",
          aiTemperature: 0.2
        }
      : {};
  const waitDefaults =
    template.kind === "wait"
      ? {
          waitMode: "duration" as const,
          waitDurationValue: 1,
          waitDurationUnit: "days" as const,
          waitConditionOperator: "equals" as const,
          waitExpectedValue: "true",
          waitEventName: "external_approval",
          waitEventTimeoutSeconds: 3600
        }
      : {};
  const mdrFormStepDefaults =
    template.kind === "mdr_form_step"
      ? {
          mdrFormStepId: "",
          mdrFormStepName: ""
        }
      : {};
  const mdrFormDefaults =
    template.kind === "mdr_form"
      ? {
          mdrFormId: "",
          mdrFormName: "",
          mdrFormSlug: ""
        }
      : {};
  const mdrApprovalDefaults =
    template.kind === "mdr_approval"
      ? {
          mdrApprovalMode: "sequential" as const,
          mdrApprovalAssigneeMode: "role" as MdrApprovalAssigneeMode,
          mdrApprovalRoles: ["Team Lead", "Finance"],
          mdrApprovalUsers: [],
          mdrApprovalFormId: "",
          mdrApprovalFormName: "",
          mdrApprovalFormSlug: "",
          mdrApprovalMinApprovals: 1,
          mdrApprovalSlaMinutes: 60,
          mdrApprovalTimeoutAction: "continue_with_warning" as const
        }
      : {};
  const mdrNotificationDefaults =
    template.kind === "mdr_notification"
      ? {
          mdrNotificationChannels: ["push"] as MdrNotificationChannel[]
        }
      : {};

  return {
    id: createNodeId(),
    type: "makeStyleNode",
    position,
    data: {
      kind: template.kind,
      title: template.label,
      subtitle: template.description,
      icon: template.icon,
      color: template.color,
      runStatus: "idle",
      ...defaultErrorConfig,
      ...crmDefaults,
      ...codeDefaults,
      ...aiDefaults,
      ...waitDefaults,
      ...mdrFormDefaults,
      ...mdrFormStepDefaults,
      ...mdrApprovalDefaults,
      ...mdrNotificationDefaults
    }
  };
}

export function resetNodeCounterForTests() {
  nodeCounter = 0;
}
