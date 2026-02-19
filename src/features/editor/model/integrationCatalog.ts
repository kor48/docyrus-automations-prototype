import { getIntegrationOption } from "./integrationOptions";

export interface IntegrationEndpointField {
  key: string;
  type: string;
}

export interface IntegrationEndpointPreview {
  endpointId: string;
  endpointLabel: string;
  rows: Record<string, unknown>[];
  fields: IntegrationEndpointField[];
}

export interface IntegrationEndpointOption {
  id: string;
  label: string;
  description: string;
}

interface EndpointFixture {
  id: string;
  label: string;
  description: string;
  rows: Record<string, unknown>[];
}

const defaultRows: Record<string, unknown>[] = [
  {
    cariKod: "CR001",
    unvan: "Ayna Tekstil A.S.",
    vergiNo: "1234567890",
    il: "Istanbul",
    telefon: "+90 212 500 10 10",
    bakiye: 128500.35,
    aktif: true,
    sonHareketTarihi: "2026-02-18T10:12:00Z"
  },
  {
    cariKod: "CR002",
    unvan: "Kuzey Gida Ltd.",
    vergiNo: "9988776655",
    il: "Ankara",
    telefon: "+90 312 450 22 19",
    bakiye: 8450.1,
    aktif: true,
    sonHareketTarihi: "2026-02-17T08:44:00Z"
  },
  {
    cariKod: "CR003",
    unvan: "Mavi Muhendislik",
    vergiNo: "5566778899",
    il: "Izmir",
    telefon: "+90 232 301 44 00",
    bakiye: -220.5,
    aktif: false,
    sonHareketTarihi: "2026-02-16T15:05:00Z"
  }
];

const integrationFixtures: Record<string, EndpointFixture[]> = {
  logo_tiger: [
    {
      id: "logo_tiger_cari_accounts",
      label: "Cari Hesap Listesi",
      description: "Muhasebe cari hesaplarini getirir",
      rows: defaultRows
    },
    {
      id: "logo_tiger_sales_invoices",
      label: "Satis Faturalari",
      description: "Kesilen faturalari getirir",
      rows: [
        {
          faturaNo: "SF-2026-001",
          cariKod: "CR001",
          tutar: 15420.78,
          paraBirimi: "TRY",
          tarih: "2026-02-17",
          durum: "Onayli"
        },
        {
          faturaNo: "SF-2026-002",
          cariKod: "CR002",
          tutar: 780.5,
          paraBirimi: "TRY",
          tarih: "2026-02-18",
          durum: "Beklemede"
        }
      ]
    }
  ],
  whatsapp: [
    {
      id: "whatsapp_contact_groups",
      label: "WhatsApp Contact Groups",
      description: "Returns available recipient groups for notifications",
      rows: [
        { groupId: "grp_ops", groupName: "Ops Team", memberCount: 14, locale: "tr-TR" },
        { groupId: "grp_sales", groupName: "Sales Team", memberCount: 9, locale: "tr-TR" },
        { groupId: "grp_exec", groupName: "Executives", memberCount: 5, locale: "en-US" }
      ]
    },
    {
      id: "whatsapp_delivery_status",
      label: "WhatsApp Delivery Status",
      description: "Returns recent delivery states for sent messages",
      rows: [
        { messageId: "wa_1001", status: "delivered", sentAt: "2026-02-18T10:20:00Z", recipient: "+905550001111" },
        { messageId: "wa_1002", status: "read", sentAt: "2026-02-18T09:50:00Z", recipient: "+905550002222" }
      ]
    }
  ],
  microsoft_teams: [
    {
      id: "teams_channels",
      label: "Teams Channels",
      description: "Returns channels available for automation messages",
      rows: [
        { teamId: "tm_ops", teamName: "Operations", channelId: "ch_incidents", channelName: "Incidents" },
        { teamId: "tm_sales", teamName: "Sales", channelId: "ch_deals", channelName: "Deal Desk" },
        { teamId: "tm_fin", teamName: "Finance", channelId: "ch_approvals", channelName: "Approvals" }
      ]
    },
    {
      id: "teams_mentions",
      label: "Teams Mention Targets",
      description: "Returns mentionable users and roles for adaptive cards",
      rows: [
        { mentionId: "usr_lina", displayName: "Lina Yilmaz", role: "Team Lead", email: "lina@demo.local" },
        { mentionId: "usr_can", displayName: "Can Aksoy", role: "Finance", email: "can@demo.local" }
      ]
    }
  ],
  google_drive: [
    {
      id: "gdrive_recent_files",
      label: "Drive Recent Files",
      description: "Returns recently modified files in selected folders",
      rows: [
        { fileId: "gd_501", fileName: "Q1-Forecast.xlsx", mimeType: "spreadsheet", owner: "finance@demo.local", modifiedAt: "2026-02-18T07:40:00Z" },
        { fileId: "gd_502", fileName: "Sales-Deck.pptx", mimeType: "presentation", owner: "sales@demo.local", modifiedAt: "2026-02-17T16:10:00Z" }
      ]
    },
    {
      id: "gdrive_folders",
      label: "Drive Folders",
      description: "Returns destination folders used in enterprise automations",
      rows: [
        { folderId: "fd_ops", folderName: "Ops Reports", sharedDrive: "Operations" },
        { folderId: "fd_legal", folderName: "Legal Contracts", sharedDrive: "Legal" }
      ]
    }
  ],
  sharepoint: [
    {
      id: "sharepoint_sites",
      label: "SharePoint Sites",
      description: "Returns connected SharePoint sites and libraries",
      rows: [
        { siteId: "sp_sales", siteName: "Sales Portal", library: "Deals" },
        { siteId: "sp_finance", siteName: "Finance Workspace", library: "Invoices" },
        { siteId: "sp_legal", siteName: "Legal Hub", library: "Contracts" }
      ]
    },
    {
      id: "sharepoint_documents",
      label: "SharePoint Documents",
      description: "Returns sample documents for review and routing",
      rows: [
        { documentId: "doc_9001", title: "Master Service Agreement", status: "pending_review", version: "v2.3" },
        { documentId: "doc_9002", title: "Procurement Policy", status: "approved", version: "v1.9" }
      ]
    }
  ],
  salesforce: [
    {
      id: "salesforce_opportunities",
      label: "Salesforce Opportunities",
      description: "Returns open opportunities for sync and scoring",
      rows: [
        { opportunityId: "op_401", accountName: "Northwind", amount: 185000, stage: "Negotiation", closeDate: "2026-03-01" },
        { opportunityId: "op_402", accountName: "Contoso", amount: 64000, stage: "Proposal", closeDate: "2026-03-12" }
      ]
    }
  ],
  servicenow: [
    {
      id: "servicenow_incidents",
      label: "ServiceNow Incidents",
      description: "Returns new incidents for triage and escalation flows",
      rows: [
        { incidentNo: "INC001234", priority: "1", category: "network", state: "new", openedAt: "2026-02-18T08:05:00Z" },
        { incidentNo: "INC001235", priority: "2", category: "application", state: "new", openedAt: "2026-02-18T08:44:00Z" }
      ]
    }
  ]
};

function createGenericFixtures(integrationKey: string): EndpointFixture[] {
  const integrationLabel = getIntegrationOption(integrationKey)?.label ?? "Integration";

  return [
    {
      id: `${integrationKey}_cari_accounts`,
      label: `${integrationLabel} Cari Kayitlari`,
      description: "Cari hesaplari endpoint uzerinden ceker",
      rows: defaultRows
    },
    {
      id: `${integrationKey}_transactions`,
      label: `${integrationLabel} Islem Hareketleri`,
      description: "Bakiye ve hareket verilerini ceker",
      rows: [
        {
          hareketNo: "HR-1001",
          cariKod: "CR001",
          islemTipi: "Tahsilat",
          tutar: 2500,
          tarih: "2026-02-17",
          aciklama: "Banka EFT"
        },
        {
          hareketNo: "HR-1002",
          cariKod: "CR002",
          islemTipi: "Fatura",
          tutar: 800,
          tarih: "2026-02-18",
          aciklama: "Hizmet faturasi"
        }
      ]
    }
  ];
}

function getFixtures(integrationKey: string): EndpointFixture[] {
  return integrationFixtures[integrationKey] ?? createGenericFixtures(integrationKey);
}

function inferType(value: unknown): string {
  if (value === null || value === undefined) {
    return "null";
  }

  if (Array.isArray(value)) {
    return "array";
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return typeof value;
  }

  if (typeof value === "object") {
    return "object";
  }

  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
      return "date";
    }

    return "string";
  }

  return typeof value;
}

export function toColumnSlug(value: string): string {
  const normalized = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036F]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();

  return normalized || "column";
}

export function getIntegrationEndpointOptions(integrationKey: string): IntegrationEndpointOption[] {
  return getFixtures(integrationKey).map((fixture) => ({
    id: fixture.id,
    label: fixture.label,
    description: fixture.description
  }));
}

export function runIntegrationEndpointMock(
  integrationKey: string,
  endpointId: string
): IntegrationEndpointPreview | null {
  const endpoint = getFixtures(integrationKey).find((fixture) => fixture.id === endpointId);
  if (!endpoint) {
    return null;
  }

  const firstRow = endpoint.rows[0] ?? {};
  const fields: IntegrationEndpointField[] = Object.keys(firstRow).map((key) => ({
    key,
    type: inferType(firstRow[key])
  }));

  return {
    endpointId: endpoint.id,
    endpointLabel: endpoint.label,
    rows: endpoint.rows,
    fields
  };
}
