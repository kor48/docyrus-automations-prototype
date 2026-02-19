import { createDefaultEdgeFilterConfig } from "./graphUtils";
import { getIntegrationOption } from "./integrationOptions";
import { createNodeFromTemplate } from "./nodeFactory";
import { getNodeTemplate } from "./nodeTemplates";
import type {
  EdgeFilterConfig,
  FlowPosition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeData,
  WorkflowNodeKind
} from "./types";

export interface AutomationTemplateNodeSpec {
  id: string;
  kind: WorkflowNodeKind;
  position: FlowPosition;
  data?: Partial<WorkflowNodeData>;
}

export interface AutomationTemplateEdgeSpec {
  source: string;
  target: string;
  filter?: Partial<EdgeFilterConfig>;
}

export interface AutomationTemplateNodePreviewItem {
  id: string;
  label: string;
  icon: string;
}

export interface AutomationTemplateDefinition {
  id: string;
  name: string;
  description: string;
  nodes: AutomationTemplateNodeSpec[];
  edges: AutomationTemplateEdgeSpec[];
}

function integrationNodeData(integrationKey: string): Partial<WorkflowNodeData> {
  const integrationOption = getIntegrationOption(integrationKey);
  if (!integrationOption) {
    return {
      integrationKey
    };
  }

  return {
    integrationKey,
    title: integrationOption.label,
    subtitle: integrationOption.description,
    icon: integrationOption.icon,
    color: integrationOption.color
  };
}

function createTemplate(
  id: string,
  name: string,
  description: string,
  nodes: AutomationTemplateNodeSpec[],
  edges: AutomationTemplateEdgeSpec[]
): AutomationTemplateDefinition {
  return {
    id,
    name,
    description,
    nodes,
    edges
  };
}

export const automationTemplates: AutomationTemplateDefinition[] = [
  createTemplate(
    "incident_escalation_center",
    "Incident Escalation Center",
    "Detects critical incidents and escalates to multiple channels with SLA wait tracking.",
    [
      {
        id: "trigger_alert",
        kind: "trigger",
        position: { x: 80, y: 230 },
        data: {
          title: "Alert Trigger",
          subtitle: "Starts on monitoring incidents"
        }
      },
      {
        id: "filter_priority",
        kind: "filter",
        position: { x: 340, y: 230 },
        data: {
          title: "Severity Filter",
          subtitle: "Only critical alerts continue"
        }
      },
      {
        id: "router_channel",
        kind: "router",
        position: { x: 600, y: 230 },
        data: {
          title: "Channel Router",
          subtitle: "Routes by team and severity"
        }
      },
      {
        id: "teams_notify",
        kind: "integration",
        position: { x: 860, y: 130 },
        data: integrationNodeData("microsoft_teams")
      },
      {
        id: "whatsapp_notify",
        kind: "integration",
        position: { x: 860, y: 320 },
        data: integrationNodeData("whatsapp")
      },
      {
        id: "wait_ack",
        kind: "wait",
        position: { x: 1110, y: 130 },
        data: {
          title: "Wait Ack",
          waitMode: "duration",
          waitDurationValue: 30,
          waitDurationUnit: "minutes"
        }
      },
      {
        id: "crm_log",
        kind: "crm",
        position: { x: 1350, y: 230 },
        data: {
          title: "Docyrus API Incident Log",
          subtitle: "Write escalation result",
          crmOperation: "write",
          crmResourceType: "datasource"
        }
      }
    ],
    [
      { source: "trigger_alert", target: "filter_priority" },
      { source: "filter_priority", target: "router_channel" },
      { source: "router_channel", target: "teams_notify", filter: { isEnabled: true, sourcePath: "severity", operator: "equals", value: "critical", priority: 1 } },
      { source: "router_channel", target: "whatsapp_notify", filter: { isEnabled: true, sourcePath: "severity", operator: "equals", value: "high", priority: 2 } },
      { source: "teams_notify", target: "wait_ack" },
      { source: "wait_ack", target: "crm_log" },
      { source: "whatsapp_notify", target: "crm_log" }
    ]
  ),
  createTemplate(
    "invoice_collection_orchestrator",
    "Invoice Collection Orchestrator",
    "Pulls overdue invoices, sends reminders, and updates payment status in Docyrus API.",
    [
      {
        id: "trigger_scheduler",
        kind: "trigger",
        position: { x: 80, y: 230 },
        data: {
          title: "Daily Trigger",
          subtitle: "Runs each business day"
        }
      },
      {
        id: "sap_fetch",
        kind: "integration",
        position: { x: 340, y: 230 },
        data: integrationNodeData("sap_s4hana")
      },
      {
        id: "filter_overdue",
        kind: "filter",
        position: { x: 600, y: 230 },
        data: {
          title: "Overdue Filter",
          subtitle: "Keeps only overdue invoices"
        }
      },
      {
        id: "router_reminder",
        kind: "router",
        position: { x: 860, y: 230 },
        data: {
          title: "Reminder Router",
          subtitle: "Branches by communication preference"
        }
      },
      {
        id: "wa_reminder",
        kind: "integration",
        position: { x: 1110, y: 140 },
        data: integrationNodeData("whatsapp")
      },
      {
        id: "teams_reminder",
        kind: "integration",
        position: { x: 1110, y: 320 },
        data: integrationNodeData("microsoft_teams")
      },
      {
        id: "wait_payment",
        kind: "wait",
        position: { x: 1360, y: 230 },
        data: {
          title: "Wait Payment",
          waitMode: "duration",
          waitDurationValue: 3,
          waitDurationUnit: "days"
        }
      },
      {
        id: "crm_update",
        kind: "crm",
        position: { x: 1610, y: 230 },
        data: {
          title: "Docyrus API Collection Update",
          subtitle: "Write payment response",
          crmOperation: "write",
          crmResourceType: "datasource"
        }
      }
    ],
    [
      { source: "trigger_scheduler", target: "sap_fetch" },
      { source: "sap_fetch", target: "filter_overdue" },
      { source: "filter_overdue", target: "router_reminder" },
      { source: "router_reminder", target: "wa_reminder", filter: { isEnabled: true, sourcePath: "channel", operator: "equals", value: "whatsapp", priority: 1 } },
      { source: "router_reminder", target: "teams_reminder", filter: { isEnabled: true, sourcePath: "channel", operator: "equals", value: "teams", priority: 2 } },
      { source: "wa_reminder", target: "wait_payment" },
      { source: "teams_reminder", target: "wait_payment" },
      { source: "wait_payment", target: "crm_update" }
    ]
  ),
  createTemplate(
    "contract_review_pipeline",
    "Contract Review Pipeline",
    "Collects contracts from SharePoint, runs approvals, and stores final decision in Docyrus API.",
    [
      {
        id: "trigger_contract",
        kind: "trigger",
        position: { x: 80, y: 230 },
        data: { title: "Contract Trigger", subtitle: "Starts when a new contract arrives" }
      },
      {
        id: "sharepoint_fetch",
        kind: "integration",
        position: { x: 330, y: 230 },
        data: integrationNodeData("sharepoint")
      },
      {
        id: "mdr_form",
        kind: "mdr_form",
        position: { x: 580, y: 230 },
        data: { title: "Contract Intake Form", subtitle: "Select and map contract request form" }
      },
      {
        id: "approval_legal",
        kind: "mdr_approval",
        position: { x: 830, y: 230 },
        data: {
          title: "Legal Approval",
          subtitle: "Sequential • Roles: Legal",
          mdrApprovalMode: "sequential",
          mdrApprovalAssigneeMode: "role",
          mdrApprovalRoles: ["Admin"],
          mdrApprovalUsers: []
        }
      },
      {
        id: "approval_finance",
        kind: "mdr_approval",
        position: { x: 1080, y: 230 },
        data: {
          title: "Finance + Procurement",
          subtitle: "Parallel • Roles: Finance, Procurement",
          mdrApprovalMode: "parallel",
          mdrApprovalAssigneeMode: "role",
          mdrApprovalRoles: ["Finance", "Procurement"],
          mdrApprovalUsers: [],
          mdrApprovalMinApprovals: 2
        }
      },
      {
        id: "teams_notify",
        kind: "integration",
        position: { x: 1330, y: 140 },
        data: integrationNodeData("microsoft_teams")
      },
      {
        id: "crm_record",
        kind: "crm",
        position: { x: 1330, y: 320 },
        data: {
          title: "Docyrus API Contract Update",
          subtitle: "Persist approval status",
          crmOperation: "write",
          crmResourceType: "datasource"
        }
      }
    ],
    [
      { source: "trigger_contract", target: "sharepoint_fetch" },
      { source: "sharepoint_fetch", target: "mdr_form" },
      { source: "mdr_form", target: "approval_legal" },
      { source: "approval_legal", target: "approval_finance" },
      { source: "approval_finance", target: "teams_notify" },
      { source: "approval_finance", target: "crm_record" }
    ]
  ),
  createTemplate(
    "lead_enrichment_ai",
    "Lead Enrichment + AI Scoring",
    "Enriches incoming leads, scores them with AI, and routes hot leads to Docyrus API.",
    [
      { id: "trigger_lead", kind: "trigger", position: { x: 80, y: 230 }, data: { title: "Lead Trigger" } },
      { id: "hubspot_pull", kind: "integration", position: { x: 330, y: 230 }, data: integrationNodeData("hubspot") },
      { id: "http_enrich", kind: "http", position: { x: 580, y: 230 }, data: { title: "Enrichment API", subtitle: "Call external data provider" } },
      { id: "ai_score", kind: "ai", position: { x: 830, y: 230 }, data: { title: "AI Lead Score", subtitle: "Predict conversion potential" } },
      { id: "code_normalize", kind: "code", position: { x: 1080, y: 230 }, data: { title: "Normalize Payload", subtitle: "Format final lead payload" } },
      { id: "router_hot", kind: "router", position: { x: 1330, y: 230 }, data: { title: "Route by Score" } },
      { id: "crm_push", kind: "crm", position: { x: 1570, y: 140 }, data: { title: "Docyrus API Upsert Lead", crmOperation: "write", crmResourceType: "datasource" } },
      { id: "slack_notify", kind: "integration", position: { x: 1570, y: 320 }, data: integrationNodeData("slack") }
    ],
    [
      { source: "trigger_lead", target: "hubspot_pull" },
      { source: "hubspot_pull", target: "http_enrich" },
      { source: "http_enrich", target: "ai_score" },
      { source: "ai_score", target: "code_normalize" },
      { source: "code_normalize", target: "router_hot" },
      { source: "router_hot", target: "crm_push", filter: { isEnabled: true, sourcePath: "confidence", operator: "gt", value: "0.8", priority: 1 } },
      { source: "router_hot", target: "slack_notify", filter: { isEnabled: true, sourcePath: "confidence", operator: "lt", value: "0.8", priority: 2 } }
    ]
  ),
  createTemplate(
    "employee_onboarding_flow",
    "Employee Onboarding Flow",
    "Runs onboarding form approvals and provisions documents and communication channels.",
    [
      { id: "trigger_hr", kind: "trigger", position: { x: 80, y: 230 }, data: { title: "HR Trigger" } },
      { id: "form_onboarding", kind: "mdr_form", position: { x: 330, y: 230 }, data: { title: "Onboarding Form" } },
      {
        id: "approval_manager",
        kind: "mdr_approval",
        position: { x: 580, y: 230 },
        data: {
          title: "Manager Approval",
          mdrApprovalMode: "sequential",
          mdrApprovalAssigneeMode: "role",
          mdrApprovalRoles: ["Team Lead"],
          mdrApprovalUsers: []
        }
      },
      { id: "teams_welcome", kind: "integration", position: { x: 830, y: 130 }, data: integrationNodeData("microsoft_teams") },
      { id: "drive_folder", kind: "integration", position: { x: 830, y: 320 }, data: integrationNodeData("google_drive") },
      { id: "wait_firstday", kind: "wait", position: { x: 1080, y: 230 }, data: { title: "Wait First Day", waitMode: "duration", waitDurationValue: 2, waitDurationUnit: "days" } },
      { id: "crm_employee", kind: "crm", position: { x: 1330, y: 230 }, data: { title: "Docyrus API Employee Update", crmOperation: "write", crmResourceType: "datasource" } }
    ],
    [
      { source: "trigger_hr", target: "form_onboarding" },
      { source: "form_onboarding", target: "approval_manager" },
      { source: "approval_manager", target: "teams_welcome" },
      { source: "approval_manager", target: "drive_folder" },
      { source: "teams_welcome", target: "wait_firstday" },
      { source: "drive_folder", target: "wait_firstday" },
      { source: "wait_firstday", target: "crm_employee" }
    ]
  ),
  createTemplate(
    "document_distribution_hub",
    "Document Distribution Hub",
    "Collects generated files and distributes them to SharePoint, Drive, and Teams.",
    [
      { id: "trigger_doc", kind: "trigger", position: { x: 80, y: 230 }, data: { title: "Document Trigger" } },
      { id: "code_prepare", kind: "code", position: { x: 330, y: 230 }, data: { title: "Prepare Payload" } },
      { id: "router_target", kind: "router", position: { x: 580, y: 230 }, data: { title: "Target Router" } },
      { id: "sharepoint_upload", kind: "integration", position: { x: 830, y: 90 }, data: integrationNodeData("sharepoint") },
      { id: "drive_upload", kind: "integration", position: { x: 830, y: 230 }, data: integrationNodeData("google_drive") },
      { id: "teams_message", kind: "integration", position: { x: 830, y: 370 }, data: integrationNodeData("microsoft_teams") },
      { id: "crm_audit", kind: "crm", position: { x: 1080, y: 230 }, data: { title: "Docyrus API Audit Record", crmOperation: "write", crmResourceType: "datasource" } }
    ],
    [
      { source: "trigger_doc", target: "code_prepare" },
      { source: "code_prepare", target: "router_target" },
      { source: "router_target", target: "sharepoint_upload", filter: { isEnabled: true, sourcePath: "destination", operator: "contains", value: "sharepoint", priority: 1 } },
      { source: "router_target", target: "drive_upload", filter: { isEnabled: true, sourcePath: "destination", operator: "contains", value: "drive", priority: 2 } },
      { source: "router_target", target: "teams_message", filter: { isEnabled: true, sourcePath: "destination", operator: "contains", value: "teams", priority: 3 } },
      { source: "sharepoint_upload", target: "crm_audit" },
      { source: "drive_upload", target: "crm_audit" },
      { source: "teams_message", target: "crm_audit" }
    ]
  ),
  createTemplate(
    "service_desk_triage",
    "Service Desk AI Triage",
    "Classifies tickets with AI, routes by urgency, and alerts the right support channel.",
    [
      { id: "trigger_ticket", kind: "trigger", position: { x: 80, y: 230 }, data: { title: "Ticket Trigger" } },
      { id: "servicenow_read", kind: "integration", position: { x: 330, y: 230 }, data: integrationNodeData("servicenow") },
      { id: "ai_classify", kind: "ai", position: { x: 580, y: 230 }, data: { title: "AI Triage" } },
      { id: "router_urgency", kind: "router", position: { x: 830, y: 230 }, data: { title: "Urgency Router" } },
      { id: "teams_l1", kind: "integration", position: { x: 1080, y: 130 }, data: integrationNodeData("microsoft_teams") },
      { id: "whatsapp_l2", kind: "integration", position: { x: 1080, y: 320 }, data: integrationNodeData("whatsapp") },
      { id: "crm_ticket", kind: "crm", position: { x: 1330, y: 230 }, data: { title: "Docyrus API Ticket Sync", crmOperation: "write", crmResourceType: "datasource" } }
    ],
    [
      { source: "trigger_ticket", target: "servicenow_read" },
      { source: "servicenow_read", target: "ai_classify" },
      { source: "ai_classify", target: "router_urgency" },
      { source: "router_urgency", target: "teams_l1", filter: { isEnabled: true, sourcePath: "urgency", operator: "equals", value: "medium", priority: 1 } },
      { source: "router_urgency", target: "whatsapp_l2", filter: { isEnabled: true, sourcePath: "urgency", operator: "equals", value: "high", priority: 2 } },
      { source: "teams_l1", target: "crm_ticket" },
      { source: "whatsapp_l2", target: "crm_ticket" }
    ]
  ),
  createTemplate(
    "sales_sync_archive",
    "Sales Sync and Archive",
    "Synchronizes sales records and archives generated reports to enterprise storage.",
    [
      { id: "trigger_sales", kind: "trigger", position: { x: 80, y: 230 }, data: { title: "Sales Trigger" } },
      { id: "salesforce_pull", kind: "integration", position: { x: 330, y: 230 }, data: integrationNodeData("salesforce") },
      { id: "code_transform", kind: "code", position: { x: 580, y: 230 }, data: { title: "Transform Dataset" } },
      { id: "sheets_push", kind: "integration", position: { x: 830, y: 90 }, data: integrationNodeData("google_sheets") },
      { id: "drive_archive", kind: "integration", position: { x: 830, y: 230 }, data: integrationNodeData("google_drive") },
      { id: "sharepoint_archive", kind: "integration", position: { x: 830, y: 370 }, data: integrationNodeData("sharepoint") },
      { id: "wait_consistency", kind: "wait", position: { x: 1080, y: 230 }, data: { title: "Wait Consistency", waitMode: "duration", waitDurationValue: 10, waitDurationUnit: "minutes" } },
      { id: "crm_commit", kind: "crm", position: { x: 1330, y: 230 }, data: { title: "Docyrus API Commit", crmOperation: "write", crmResourceType: "datasource" } }
    ],
    [
      { source: "trigger_sales", target: "salesforce_pull" },
      { source: "salesforce_pull", target: "code_transform" },
      { source: "code_transform", target: "sheets_push" },
      { source: "code_transform", target: "drive_archive" },
      { source: "code_transform", target: "sharepoint_archive" },
      { source: "sheets_push", target: "wait_consistency" },
      { source: "drive_archive", target: "wait_consistency" },
      { source: "sharepoint_archive", target: "wait_consistency" },
      { source: "wait_consistency", target: "crm_commit" }
    ]
  ),
  createTemplate(
    "meeting_followup_factory",
    "Meeting Follow-up Factory",
    "Summarizes meeting outputs and pushes follow-up tasks across communication tools.",
    [
      { id: "trigger_meeting", kind: "trigger", position: { x: 80, y: 230 }, data: { title: "Meeting End Trigger" } },
      { id: "teams_transcript", kind: "integration", position: { x: 330, y: 230 }, data: integrationNodeData("microsoft_teams") },
      { id: "ai_summary", kind: "ai", position: { x: 580, y: 230 }, data: { title: "AI Summary" } },
      { id: "gmail_send", kind: "integration", position: { x: 830, y: 120 }, data: integrationNodeData("gmail") },
      { id: "outlook_send", kind: "integration", position: { x: 830, y: 320 }, data: integrationNodeData("microsoft_outlook") },
      { id: "drive_store", kind: "integration", position: { x: 1080, y: 230 }, data: integrationNodeData("google_drive") },
      { id: "crm_update", kind: "crm", position: { x: 1330, y: 230 }, data: { title: "Docyrus API Follow-up Update", crmOperation: "write", crmResourceType: "datasource" } }
    ],
    [
      { source: "trigger_meeting", target: "teams_transcript" },
      { source: "teams_transcript", target: "ai_summary" },
      { source: "ai_summary", target: "gmail_send" },
      { source: "ai_summary", target: "outlook_send" },
      { source: "gmail_send", target: "drive_store" },
      { source: "outlook_send", target: "drive_store" },
      { source: "drive_store", target: "crm_update" }
    ]
  ),
  createTemplate(
    "masterdata_change_control",
    "Masterdata Change Control",
    "Runs controlled masterdata requests with staged approvals, waiting periods, and final commit.",
    [
      { id: "trigger_request", kind: "trigger", position: { x: 80, y: 230 }, data: { title: "Request Trigger" } },
      { id: "form_request", kind: "mdr_form", position: { x: 330, y: 230 }, data: { title: "Masterdata Request Form" } },
      {
        id: "approval_stage1",
        kind: "mdr_approval",
        position: { x: 580, y: 230 },
        data: {
          title: "Stage 1 Approval",
          mdrApprovalMode: "sequential",
          mdrApprovalAssigneeMode: "role",
          mdrApprovalRoles: ["Team Lead"],
          mdrApprovalUsers: [],
          mdrApprovalSlaMinutes: 90
        }
      },
      {
        id: "wait_revision",
        kind: "wait",
        position: { x: 830, y: 230 },
        data: {
          title: "Revision Window",
          waitMode: "duration",
          waitDurationValue: 1,
          waitDurationUnit: "days"
        }
      },
      {
        id: "approval_stage2",
        kind: "mdr_approval",
        position: { x: 1080, y: 230 },
        data: {
          title: "Stage 2 Approval",
          mdrApprovalMode: "parallel",
          mdrApprovalAssigneeMode: "role",
          mdrApprovalRoles: ["Finance", "Procurement"],
          mdrApprovalUsers: [],
          mdrApprovalMinApprovals: 2
        }
      },
      { id: "router_decision", kind: "router", position: { x: 1330, y: 230 }, data: { title: "Decision Router" } },
      { id: "teams_notice", kind: "integration", position: { x: 1580, y: 130 }, data: integrationNodeData("microsoft_teams") },
      { id: "crm_commit", kind: "crm", position: { x: 1580, y: 320 }, data: { title: "Docyrus API Commit Masterdata", crmOperation: "write", crmResourceType: "datasource" } }
    ],
    [
      { source: "trigger_request", target: "form_request" },
      { source: "form_request", target: "approval_stage1" },
      { source: "approval_stage1", target: "wait_revision" },
      { source: "wait_revision", target: "approval_stage2" },
      { source: "approval_stage2", target: "router_decision" },
      { source: "router_decision", target: "teams_notice", filter: { isEnabled: true, sourcePath: "_status", operator: "equals", value: "approved", priority: 1 } },
      { source: "router_decision", target: "crm_commit", filter: { isEnabled: true, sourcePath: "_status", operator: "equals", value: "approved", priority: 2 } }
    ]
  )
];

function toTemplateNodePreviewItem(spec: AutomationTemplateNodeSpec): AutomationTemplateNodePreviewItem {
  const defaultTemplate = getNodeTemplate(spec.kind);
  const integrationKey =
    spec.kind === "integration" && typeof spec.data?.integrationKey === "string"
      ? spec.data.integrationKey
      : null;
  const integrationOption = integrationKey ? getIntegrationOption(integrationKey) : null;

  return {
    id: spec.id,
    label:
      typeof spec.data?.title === "string" && spec.data.title.trim().length > 0
        ? spec.data.title
        : integrationOption?.label ?? defaultTemplate.label,
    icon:
      typeof spec.data?.icon === "string" && spec.data.icon.trim().length > 0
        ? spec.data.icon
        : integrationOption?.icon ?? defaultTemplate.icon
  };
}

export function getAutomationTemplatePreviewNodes(
  template: AutomationTemplateDefinition
): AutomationTemplateNodePreviewItem[] {
  return template.nodes.map((spec) => toTemplateNodePreviewItem(spec));
}

export function getAutomationTemplateById(
  templateId: string
): AutomationTemplateDefinition | undefined {
  return automationTemplates.find((template) => template.id === templateId);
}

export function createGraphFromAutomationTemplate(
  template: AutomationTemplateDefinition
): { nodes: WorkflowNode[]; edges: WorkflowEdge[] } {
  const nodeBySpecId: Record<string, WorkflowNode> = {};

  const nodes = template.nodes.map((nodeSpec) => {
    const templateNode = getNodeTemplate(nodeSpec.kind);
    const createdNode = createNodeFromTemplate(templateNode, nodeSpec.position);
    const mergedData: WorkflowNodeData = {
      ...createdNode.data,
      ...nodeSpec.data,
      kind: nodeSpec.kind,
      runStatus: "idle"
    };

    const node: WorkflowNode = {
      ...createdNode,
      id: `tpl_${template.id}_${nodeSpec.id}`,
      position: nodeSpec.position,
      data: mergedData,
      selected: false
    };
    nodeBySpecId[nodeSpec.id] = node;
    return node;
  });

  const edges: WorkflowEdge[] = template.edges.flatMap((edgeSpec, index) => {
    const sourceNode = nodeBySpecId[edgeSpec.source];
    const targetNode = nodeBySpecId[edgeSpec.target];
    if (!sourceNode || !targetNode || sourceNode.id === targetNode.id) {
      return [];
    }

    return [
      {
        id: `edge_tpl_${template.id}_${edgeSpec.source}_${edgeSpec.target}_${index + 1}`,
        source: sourceNode.id,
        sourceHandle: "out",
        target: targetNode.id,
        targetHandle: "in",
        type: "filterEdge",
        animated: false,
        selectable: true,
        selected: false,
        data: {
          filter: {
            ...createDefaultEdgeFilterConfig(),
            ...(edgeSpec.filter ?? {})
          }
        }
      }
    ];
  });

  return {
    nodes,
    edges
  };
}
