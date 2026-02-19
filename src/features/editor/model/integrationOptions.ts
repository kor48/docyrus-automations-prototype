import type { IntegrationOption } from "./types";

export const integrationOptions: IntegrationOption[] = [
  {
    key: "logo_tiger",
    label: "Logo Tiger",
    description: "Muhasebe cari ve fatura verilerini ceker",
    color: "#d9480f",
    icon: "LT"
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    description: "Send customer and team notifications over WhatsApp",
    color: "#25d366",
    icon: "WA"
  },
  {
    key: "microsoft_teams",
    label: "Microsoft Teams",
    description: "Post adaptive cards and alerts to Teams channels",
    color: "#5b5fc7",
    icon: "TM"
  },
  {
    key: "google_drive",
    label: "Google Drive",
    description: "Manage files and folders in shared drives",
    color: "#0f9d58",
    icon: "GD"
  },
  {
    key: "sharepoint",
    label: "SharePoint",
    description: "Read and write enterprise documents and lists",
    color: "#0078d4",
    icon: "SP"
  },
  {
    key: "salesforce",
    label: "Salesforce",
    description: "Sync opportunities, accounts, and contact activities",
    color: "#00a1e0",
    icon: "SF"
  },
  {
    key: "sap_s4hana",
    label: "SAP S/4HANA",
    description: "Fetch and update finance and procurement records",
    color: "#0d47a1",
    icon: "SA"
  },
  {
    key: "servicenow",
    label: "ServiceNow",
    description: "Read incidents and update ITSM workflows",
    color: "#62d84e",
    icon: "SN"
  },
  {
    key: "jira",
    label: "Jira",
    description: "Create and track issues in engineering projects",
    color: "#0052cc",
    icon: "JR"
  },
  {
    key: "microsoft_outlook",
    label: "Microsoft Outlook",
    description: "Send enterprise email and calendar updates",
    color: "#0072c6",
    icon: "OL"
  },
  {
    key: "onedrive",
    label: "OneDrive",
    description: "Store and retrieve files for distributed teams",
    color: "#0364b8",
    icon: "OD"
  },
  {
    key: "zendesk",
    label: "Zendesk",
    description: "Manage support tickets and customer conversations",
    color: "#03363d",
    icon: "ZD"
  },
  {
    key: "slack",
    label: "Slack",
    description: "Send channel messages and notifications",
    color: "#4a154b",
    icon: "SL"
  },
  {
    key: "gmail",
    label: "Gmail",
    description: "Send and process email messages",
    color: "#ea4335",
    icon: "GM"
  },
  {
    key: "google_sheets",
    label: "Google Sheets",
    description: "Read and write spreadsheet rows",
    color: "#16a34a",
    icon: "GS"
  },
  {
    key: "notion",
    label: "Notion",
    description: "Create and update Notion pages",
    color: "#111827",
    icon: "NT"
  },
  {
    key: "hubspot",
    label: "HubSpot",
    description: "Sync contacts, deals, and activities",
    color: "#f97316",
    icon: "HS"
  },
  {
    key: "airtable",
    label: "Airtable",
    description: "Manage base records via API",
    color: "#2563eb",
    icon: "AT"
  },
  {
    key: "webhook",
    label: "Webhook",
    description: "Push data to custom HTTP endpoints",
    color: "#0f766e",
    icon: "WH"
  }
];

export function getIntegrationOption(key: string): IntegrationOption | undefined {
  return integrationOptions.find((option) => option.key === key);
}
