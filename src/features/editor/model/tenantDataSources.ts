import type {
  TenantAppOption,
  TenantDataSourceFieldOption,
  TenantDataSourceOption,
  TenantTemplateOption,
  TenantTemplateVariableOption,
  TenantOption
} from "./types";

export const defaultTenantId = "tenant_2483";

export const tenantOptions: TenantOption[] = [
  {
    id: defaultTenantId,
    name: "Default Tenant (2483)",
    slug: "tenant_2483"
  }
];

export const tenantAppOptions: TenantAppOption[] = [
  {
    id: "base",
    tenantId: defaultTenantId,
    name: "Base",
    slug: "base",
    type: "external-app"
  },
  {
    id: "019c57b8-0e7c-72e9-aa92-df41a3fd01fa",
    tenantId: defaultTenantId,
    name: "Call Center CRM",
    slug: "base_callcenter",
    type: "external-app"
  },
  {
    id: "c65277bc-b365-11ed-8df0-f378f6f66b34",
    tenantId: defaultTenantId,
    name: "Default Customizations App",
    slug: "custom",
    type: "inline-app"
  },
  {
    id: "019c51d9-1e6c-76f6-aaef-75850c5b43bb",
    tenantId: defaultTenantId,
    name: "HR System",
    slug: "app77896dfc",
    type: "external-app"
  },
  {
    id: "019c66ac-d062-7677-a230-dc3554e229f3",
    tenantId: defaultTenantId,
    name: "Leave Management",
    slug: "app51cccff2",
    type: "inline-app"
  },
  {
    id: "019c66ad-5e8a-7796-9d91-df32bdd84987",
    tenantId: defaultTenantId,
    name: "Leave Management (Alt)",
    slug: "app1939554c",
    type: "inline-app"
  },
  {
    id: "019c6696-4db8-7a7b-9109-7e57a8823c8b",
    tenantId: defaultTenantId,
    name: "Leave Management (Core)",
    slug: "app3394b8ce",
    type: "inline-app"
  },
  {
    id: "019c4a12-9128-7b02-b1ee-9b8dc5cd6f74",
    tenantId: defaultTenantId,
    name: "Project Management",
    slug: "base_pm",
    type: "external-app"
  },
  {
    id: "019c4b95-bd68-768f-b0d9-b5f9ad0a91d7",
    tenantId: defaultTenantId,
    name: "Sales CRM",
    slug: "base_crm",
    type: "external-app"
  },
  {
    id: "019c6ab0-6603-7dfc-9d02-69b32ebb0072",
    tenantId: defaultTenantId,
    name: "Talent Management",
    slug: "appbe8669a6",
    type: "inline-app"
  },
  {
    id: "019c4b95-2dc0-70ac-950e-69ef03203bca",
    tenantId: defaultTenantId,
    name: "Team Inbox",
    slug: "base_inbox",
    type: "external-app"
  },
  {
    id: "019c4c6c-6efa-70b0-91bc-0bb75de83218",
    tenantId: defaultTenantId,
    name: "Test App",
    slug: "appb0edcbdc",
    type: "external-app"
  },
  {
    id: "recruiter_copilot",
    tenantId: defaultTenantId,
    name: "Recruiter Copilot",
    slug: "recruiter_copilot",
    type: "external-app"
  }
];

// Snapshot from current tenant via docyrus-architect MCP for CRM picker prototype.
export const tenantDataSourceOptions: TenantDataSourceOption[] = [
  { tenantId: defaultTenantId, dataSourceId: "01936366-308a-706f-93d2-fe22e9033588", name: "City", appSlug: "base", dataSourceSlug: "city" },
  { tenantId: defaultTenantId, dataSourceId: "a0b62894-5c36-11ee-93a4-9bd9bd81dc46", name: "Canned Response", appSlug: "base", dataSourceSlug: "canned_response" },
  { tenantId: defaultTenantId, dataSourceId: "f42b3daa-ca43-11ed-be9d-6fe3a1a7b37c", name: "Thread", appSlug: "base", dataSourceSlug: "thread" },
  { tenantId: defaultTenantId, dataSourceId: "019560a3-51a0-715c-aedf-13c19449faa6", name: "State (Region)", appSlug: "base", dataSourceSlug: "state" },
  { tenantId: defaultTenantId, dataSourceId: "32aa7486-997c-11ed-865a-9b3791ed972b", name: "Project", appSlug: "base", dataSourceSlug: "project" },
  { tenantId: defaultTenantId, dataSourceId: "62777a62-cc9c-11ed-8df5-5b05b29a65b4", name: "Time Entry", appSlug: "base", dataSourceSlug: "time_entry" },
  { tenantId: defaultTenantId, dataSourceId: "f3bb78dc-a3a9-11ed-8187-23b4364653e4", name: "Activity", appSlug: "base", dataSourceSlug: "activity" },
  { tenantId: defaultTenantId, dataSourceId: "16cdd8ce-b1ba-11ed-98dd-bbc1d0983877", name: "Event", appSlug: "base", dataSourceSlug: "event" },
  { tenantId: defaultTenantId, dataSourceId: "65b76c40-a394-11ed-8187-f36692d9dfe9", name: "Organization", appSlug: "base", dataSourceSlug: "organization" },
  { tenantId: defaultTenantId, dataSourceId: "3f53782c-997c-11ed-825a-8f08d22580f9", name: "Task", appSlug: "base", dataSourceSlug: "task" },
  { tenantId: defaultTenantId, dataSourceId: "ec0463a2-a394-11ed-a35b-dfde9927db03", name: "Contact", appSlug: "base", dataSourceSlug: "contact" },
  { tenantId: defaultTenantId, dataSourceId: "bb0b2f70-97c7-11ed-8983-93818dd6bc9f", name: "Docyments", appSlug: "base", dataSourceSlug: "docyment" },
  { tenantId: defaultTenantId, dataSourceId: "010e9ce2-ca44-11ed-bda6-6b0c6905cf5e", name: "Message", appSlug: "base", dataSourceSlug: "message" },
  { tenantId: defaultTenantId, dataSourceId: "1a58d9ec-6f3f-11ee-91ce-17d2923dbb42", name: "Calendar", appSlug: "base", dataSourceSlug: "calendar" },
  { tenantId: defaultTenantId, dataSourceId: "6048ff7a-5c36-11ee-ab0d-7312b5117711", name: "Thread Category", appSlug: "base", dataSourceSlug: "thread_category" },
  { tenantId: defaultTenantId, dataSourceId: "487c299a-b1b8-11ed-90cf-4b0f814eb34a", name: "Country", appSlug: "base", dataSourceSlug: "country" },
  { tenantId: defaultTenantId, dataSourceId: "1870d1d6-74a6-11ee-b9cc-b782ad8c5cb2", name: "Section", appSlug: "base", dataSourceSlug: "section" },
  { tenantId: defaultTenantId, dataSourceId: "019c48d0-506a-7ad1-9a4d-20acbc82f300", name: "Product", appSlug: "base_crm", dataSourceSlug: "product" },
  { tenantId: defaultTenantId, dataSourceId: "019c48d0-51dc-7bf4-8254-4cce1d9310be", name: "Deal Product", appSlug: "base_crm", dataSourceSlug: "deal_product" },
  { tenantId: defaultTenantId, dataSourceId: "019c48d0-5493-7a77-ace1-6202e00606d7", name: "Deals", appSlug: "base_crm", dataSourceSlug: "deals" },
  { tenantId: defaultTenantId, dataSourceId: "019c48d0-58a6-7cd5-8b11-dfb7669059fe", name: "Sales Order Item", appSlug: "base_crm", dataSourceSlug: "sales_order_item" },
  { tenantId: defaultTenantId, dataSourceId: "019c48d0-5adf-72bc-a94e-6c10e9fa913a", name: "Sales Order", appSlug: "base_crm", dataSourceSlug: "sales_order" },
  { tenantId: defaultTenantId, dataSourceId: "019c48d0-5c6f-77aa-ba5a-3a3065c46036", name: "Leads", appSlug: "base_crm", dataSourceSlug: "leads" },
  { tenantId: defaultTenantId, dataSourceId: "019c4a18-0107-77be-b8ee-923bc56d7466", name: "Portfolio", appSlug: "base_pm", dataSourceSlug: "portfolio" },
  { tenantId: defaultTenantId, dataSourceId: "019c4bf7-53dd-7191-b78a-bc653457d178", name: "Goal", appSlug: "base_pm", dataSourceSlug: "goal" },
  { tenantId: defaultTenantId, dataSourceId: "019c6591-b709-76c1-b3ea-1585c5d59cd7", name: "Campaign", appSlug: "base_callcenter", dataSourceSlug: "campaign" },
  { tenantId: defaultTenantId, dataSourceId: "019c6591-d589-70bc-862d-9dbc95ef40ae", name: "Call", appSlug: "base_callcenter", dataSourceSlug: "call" },
  { tenantId: defaultTenantId, dataSourceId: "019c6592-18cc-7a21-a8dd-35539ec6e19a", name: "Call Activity", appSlug: "base_callcenter", dataSourceSlug: "call_activity" },
  { tenantId: defaultTenantId, dataSourceId: "019c6592-2137-7619-8ddf-406f702b2479", name: "Campaign Item", appSlug: "base_callcenter", dataSourceSlug: "campaign_item" },
  { tenantId: defaultTenantId, dataSourceId: "019c6592-284d-7a7b-9be1-853cbe8cab8a", name: "Callback", appSlug: "base_callcenter", dataSourceSlug: "callback" },
  { tenantId: defaultTenantId, dataSourceId: "019c670a-3069-7ff8-a972-a99fcf1050cd", name: "Telephony Team", appSlug: "base_callcenter", dataSourceSlug: "telephony_team" },
  { tenantId: defaultTenantId, dataSourceId: "019c670a-30f3-75a2-abd9-607f265c5451", name: "Telephony Queue", appSlug: "base_callcenter", dataSourceSlug: "telephony_queue" },
  { tenantId: defaultTenantId, dataSourceId: "019c66ed-ecf2-74e1-8256-a94f2fcb2f73", name: "Employee", appSlug: "app77896dfc", dataSourceSlug: "employees" },
  { tenantId: defaultTenantId, dataSourceId: "019c66d3-d304-7d8d-a912-db356ca54479", name: "Position", appSlug: "app77896dfc", dataSourceSlug: "positions" },
  { tenantId: defaultTenantId, dataSourceId: "019c531f-5590-772f-8196-4e52fa2bb062", name: "Department", appSlug: "app77896dfc", dataSourceSlug: "departments" },
  { tenantId: defaultTenantId, dataSourceId: "019c6ab0-6613-7087-9e69-b03a233ebc8a", name: "Candidates", appSlug: "appbe8669a6", dataSourceSlug: "candidates" },
  { tenantId: defaultTenantId, dataSourceId: "019c6ab0-6613-7c7f-969e-fb8373ccadf2", name: "Job Openings", appSlug: "appbe8669a6", dataSourceSlug: "job_openings" },
  { tenantId: defaultTenantId, dataSourceId: "019c6ab0-6613-7f9e-849a-67507b44dc78", name: "Job Applications", appSlug: "appbe8669a6", dataSourceSlug: "job_applications" },
  { tenantId: defaultTenantId, dataSourceId: "019c6ab0-6614-71fc-8597-f0f6a03d13c9", name: "Interviews", appSlug: "appbe8669a6", dataSourceSlug: "interviews" },
  { tenantId: defaultTenantId, dataSourceId: "019c6ab0-6614-7400-b84e-3ffac353d098", name: "Interview Feedback", appSlug: "appbe8669a6", dataSourceSlug: "interview_feedback" },
  { tenantId: defaultTenantId, dataSourceId: "019c6ab0-6614-75ec-b5af-64cb7d2efed8", name: "Offer Letters", appSlug: "appbe8669a6", dataSourceSlug: "offer_letters" },
  { tenantId: defaultTenantId, dataSourceId: "019c6ab0-6614-77d7-9616-2beb4965e777", name: "Recruitment Pipelines", appSlug: "appbe8669a6", dataSourceSlug: "recruitment_pipeline" },
  { tenantId: defaultTenantId, dataSourceId: "01936201-3705-7d0a-a068-2bf5ca04cb60", name: "Job Description", appSlug: "recruiter_copilot", dataSourceSlug: "job_description" },
  { tenantId: defaultTenantId, dataSourceId: "01936202-cfee-7b9a-8a5d-ac0a208dd35c", name: "Job Applicant", appSlug: "recruiter_copilot", dataSourceSlug: "job_applicant" },
  { tenantId: defaultTenantId, dataSourceId: "01936202-32a0-7cb8-a9aa-a1ac4a8c9faa", name: "Job Opening", appSlug: "recruiter_copilot", dataSourceSlug: "job_opening" }
];

const commonDefaultFields: TenantDataSourceFieldOption[] = [
  { label: "ID", slug: "id", type: "uuid" },
  { label: "Autonumber ID", slug: "autonumber_id", type: "number" },
  { label: "Created By", slug: "created_by", type: "uuid" },
  { label: "Created On", slug: "created_on", type: "timestamp" },
  { label: "Last Modified On", slug: "last_modified_on", type: "timestamp" },
  { label: "Last Modified By", slug: "last_modified_by", type: "uuid" },
  { label: "Name", slug: "name", type: "field-text" }
];

const fieldMapBySlug: Record<string, TenantDataSourceFieldOption[]> = {
  city: [
    ...commonDefaultFields,
    { label: "Flag", slug: "flag", type: "field-number" },
    { label: "Latitude", slug: "latitude", type: "field-text" },
    { label: "Longitude", slug: "longitude", type: "field-text" },
    { label: "Country", slug: "country", type: "field-relation" }
  ],
  contact: [
    ...commonDefaultFields,
    { label: "Email", slug: "email", type: "field-email" },
    { label: "Organization", slug: "organization", type: "field-relation" },
    { label: "Job Title", slug: "job_title", type: "field-text" },
    { label: "Mobile", slug: "mobile", type: "field-phone" }
  ],
  organization: [
    ...commonDefaultFields,
    { label: "Type", slug: "type", type: "field-select" },
    { label: "Industry", slug: "industry", type: "field-select" },
    { label: "Phone", slug: "phone", type: "field-phone" },
    { label: "Website", slug: "website", type: "field-text" },
    { label: "Address", slug: "address", type: "field-textarea" }
  ],
  task: [
    ...commonDefaultFields,
    { label: "Organization", slug: "organization", type: "field-relation" },
    { label: "Section", slug: "section", type: "field-relation" },
    { label: "Status", slug: "status", type: "field-status" },
    { label: "Priority", slug: "priority", type: "field-select" },
    { label: "Project", slug: "project", type: "field-relation" }
  ],
  leads: [
    ...commonDefaultFields,
    { label: "Lead Status", slug: "lead_status", type: "field-status" },
    { label: "Lead Source", slug: "lead_source", type: "field-select" },
    { label: "Phone", slug: "phone", type: "field-phone" },
    { label: "Email", slug: "email", type: "field-email" },
    { label: "Company Name", slug: "company_name", type: "field-relation" },
    { label: "Lead Type", slug: "lead_type", type: "field-select" }
  ],
  deals: [
    ...commonDefaultFields,
    { label: "Stage", slug: "stage", type: "field-status" },
    { label: "Expected Revenue", slug: "expected_revenue", type: "field-money" },
    { label: "Deal Value", slug: "deal_value", type: "field-money" },
    { label: "Expected Closing Date", slug: "expected_closing_date", type: "field-date" },
    { label: "Products", slug: "products", type: "field-list" },
    { label: "Organizations", slug: "organizations", type: "field-relation" }
  ],
  product: [
    ...commonDefaultFields,
    { label: "Unit Price", slug: "unit_price", type: "field-money" },
    { label: "Unit", slug: "Unit", type: "field-select" },
    { label: "Category", slug: "category", type: "field-relation" },
    { label: "Tax", slug: "tax", type: "field-number" },
    { label: "Product Code", slug: "product_code", type: "field-text" }
  ],
  sales_order: [
    ...commonDefaultFields,
    { label: "Grand Total", slug: "grand_total", type: "field-money" },
    { label: "Status", slug: "status", type: "field-status" },
    { label: "Tax Total", slug: "tax_total", type: "field-money" },
    { label: "Products", slug: "products", type: "field-list" },
    { label: "Sub Total", slug: "sub_total", type: "field-money" }
  ],
  campaign: [
    ...commonDefaultFields,
    { label: "Status", slug: "status", type: "field-status" },
    { label: "Dialer Mode", slug: "dialer_mode", type: "field-select" },
    { label: "Source Type", slug: "source_type", type: "field-select" },
    { label: "Total Records", slug: "total_records", type: "field-number" },
    { label: "Assigned Agents", slug: "assigned_agents", type: "field-userMultiSelect" }
  ],
  call: [
    ...commonDefaultFields,
    { label: "Call ID", slug: "call_id", type: "field-text" },
    { label: "Direction", slug: "direction", type: "field-select" },
    { label: "State", slug: "state", type: "field-status" },
    { label: "Outcome", slug: "outcome", type: "field-select" },
    { label: "Duration (seconds)", slug: "duration_seconds", type: "field-number" }
  ],
  call_activity: [
    ...commonDefaultFields,
    { label: "Call", slug: "call", type: "field-relation" },
    { label: "Disposition", slug: "disposition", type: "field-select" },
    { label: "Follow-up Required", slug: "followup_required", type: "field-switch" },
    { label: "Recording URL", slug: "recording_url", type: "field-url" }
  ],
  employees: [
    ...commonDefaultFields,
    { label: "Employee Number", slug: "employee_number", type: "field-text" },
    { label: "First Name", slug: "first_name", type: "field-text" },
    { label: "Position", slug: "position_id", type: "field-relation" },
    { label: "Department", slug: "department_id", type: "field-relation" },
    { label: "Active", slug: "is_active", type: "field-checkbox" }
  ],
  positions: [
    ...commonDefaultFields,
    { label: "Position Code", slug: "code", type: "field-text" },
    { label: "Position Title", slug: "title", type: "field-text" },
    { label: "Department", slug: "department_id", type: "field-relation" },
    { label: "Minimum Salary", slug: "min_salary", type: "field-number" },
    { label: "Maximum Salary", slug: "max_salary", type: "field-number" }
  ],
  leave_requests: [
    ...commonDefaultFields,
    { label: "Employee", slug: "employee", type: "field-relation" },
    { label: "Leave Type", slug: "leave_type", type: "field-relation" },
    { label: "Start Date", slug: "start_date", type: "field-date" },
    { label: "End Date", slug: "end_date", type: "field-date" },
    { label: "Status", slug: "status", type: "field-status" }
  ],
  candidates: [
    ...commonDefaultFields,
    { label: "Status", slug: "status", type: "field-status" },
    { label: "Email", slug: "email", type: "field-email" },
    { label: "Phone", slug: "phone", type: "field-phone" },
    { label: "Position", slug: "position", type: "field-relation" }
  ],
  job_openings: [
    ...commonDefaultFields,
    { label: "Status", slug: "status", type: "field-status" },
    { label: "Department", slug: "department", type: "field-text" },
    { label: "Location", slug: "location", type: "field-text" },
    { label: "Minimum Salary", slug: "salary_min", type: "field-money" },
    { label: "Maximum Salary", slug: "salary_max", type: "field-money" }
  ],
  job_applications: [
    ...commonDefaultFields,
    { label: "Candidate", slug: "candidate", type: "field-relation" },
    { label: "Job Opening", slug: "job_opening", type: "field-relation" },
    { label: "Status", slug: "status", type: "field-status" },
    { label: "Applied At", slug: "applied_at", type: "field-dateTime" }
  ],
  interviews: [
    ...commonDefaultFields,
    { label: "Candidate", slug: "candidate", type: "field-relation" },
    { label: "Interviewer", slug: "interviewer", type: "field-relation" },
    { label: "Schedule", slug: "schedule", type: "field-dateTime" },
    { label: "Outcome", slug: "outcome", type: "field-select" }
  ],
  message: [
    ...commonDefaultFields,
    { label: "Subject", slug: "subject", type: "field-text" },
    { label: "Direction", slug: "direction", type: "field-select" },
    { label: "Thread", slug: "thread", type: "field-relation" },
    { label: "Body", slug: "body", type: "field-htmlEditor" },
    { label: "Sent At", slug: "sent_at", type: "field-dateTime" }
  ]
};

export const tenantTemplateOptions: TenantTemplateOption[] = [
  {
    tenantId: defaultTenantId,
    templateId: "tmpl_mail_welcome",
    name: "Welcome Mail Template",
    slug: "welcome_mail",
    templateType: "mail",
    description: "Yeni kayit olan musterilere karsilama maili",
    subjectTemplate: "Hos geldin {{full_name}}",
    bodyTemplate:
      "Merhaba {{full_name}},\n\n{{company_name}} hesabina hos geldin. Bu hesap {{owner_name}} tarafindan olusturuldu.\n\nIyi calismalar.",
    variables: [
      {
        key: "full_name",
        label: "Full Name",
        type: "string",
        required: true,
        sample: "Ayse Yilmaz"
      },
      {
        key: "company_name",
        label: "Company Name",
        type: "string",
        required: true,
        sample: "Docyrus"
      },
      {
        key: "owner_name",
        label: "Owner Name",
        type: "string",
        required: false,
        sample: "Ozgur"
      }
    ]
  },
  {
    tenantId: defaultTenantId,
    templateId: "tmpl_offer_standard",
    name: "Teklif Sablonu - Standart",
    slug: "offer_standard",
    templateType: "offer",
    description: "Satis teklif ciktilari icin standart sablon",
    subjectTemplate: "{{customer_name}} icin teklif",
    bodyTemplate:
      "Merhaba {{customer_name}},\n\n{{product_name}} urunu icin teklif tutari {{offer_total}} {{currency}} olarak hazirlandi.\nTeklif tarihi: {{offer_date}}",
    variables: [
      {
        key: "customer_name",
        label: "Customer Name",
        type: "string",
        required: true,
        sample: "Atlas Lojistik"
      },
      {
        key: "product_name",
        label: "Product Name",
        type: "string",
        required: true,
        sample: "Bulut ERP"
      },
      {
        key: "offer_total",
        label: "Offer Total",
        type: "number",
        required: true,
        sample: "125000"
      },
      {
        key: "currency",
        label: "Currency",
        type: "string",
        required: true,
        sample: "TRY"
      },
      {
        key: "offer_date",
        label: "Offer Date",
        type: "date",
        required: false,
        sample: "2026-02-18"
      }
    ]
  },
  {
    tenantId: defaultTenantId,
    templateId: "tmpl_message_followup",
    name: "Follow-up Mesaj Sablonu",
    slug: "followup_message",
    templateType: "message",
    description: "Gorusme sonrasi takip mesaji",
    bodyTemplate:
      "Merhaba {{contact_name}},\n{{meeting_topic}} hakkindaki gorusmemiz sonrasinda sana donus yapiyorum. Son tarih: {{deadline}}",
    variables: [
      {
        key: "contact_name",
        label: "Contact Name",
        type: "string",
        required: true,
        sample: "Murat"
      },
      {
        key: "meeting_topic",
        label: "Meeting Topic",
        type: "string",
        required: true,
        sample: "2026 Yol Haritasi"
      },
      {
        key: "deadline",
        label: "Deadline",
        type: "date",
        required: false,
        sample: "2026-03-02"
      }
    ]
  },
  {
    tenantId: defaultTenantId,
    templateId: "tmpl_doc_contract",
    name: "Sozlesme Ozet Sablonu",
    slug: "contract_summary",
    templateType: "document",
    description: "Sozlesme olusturma ozet sablonu",
    bodyTemplate:
      "Musteri: {{customer_name}}\nSozlesme No: {{contract_no}}\nBaslangic: {{start_date}}\nBitis: {{end_date}}",
    variables: [
      {
        key: "customer_name",
        label: "Customer Name",
        type: "string",
        required: true,
        sample: "Orion Teknoloji"
      },
      {
        key: "contract_no",
        label: "Contract Number",
        type: "string",
        required: true,
        sample: "C-2026-019"
      },
      {
        key: "start_date",
        label: "Start Date",
        type: "date",
        required: true,
        sample: "2026-03-01"
      },
      {
        key: "end_date",
        label: "End Date",
        type: "date",
        required: true,
        sample: "2027-03-01"
      }
    ]
  }
];

export function findTenantById(tenantId: string): TenantOption | undefined {
  return tenantOptions.find((tenant) => tenant.id === tenantId);
}

export function getAppsByTenantId(tenantId: string): TenantAppOption[] {
  return tenantAppOptions
    .filter((app) => app.tenantId === tenantId)
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function findTenantAppBySlug(tenantId: string, appSlug: string): TenantAppOption | undefined {
  return tenantAppOptions.find((app) => app.tenantId === tenantId && app.slug === appSlug);
}

export function getDataSourcesByTenantAndApp(tenantId: string, appSlug: string): TenantDataSourceOption[] {
  return tenantDataSourceOptions
    .filter((dataSource) => dataSource.tenantId === tenantId && dataSource.appSlug === appSlug)
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function findTenantDataSourceById(dataSourceId: string): TenantDataSourceOption | undefined {
  return tenantDataSourceOptions.find((option) => option.dataSourceId === dataSourceId);
}

export function getTenantDataSourceFields(dataSourceId: string): TenantDataSourceFieldOption[] {
  const option = findTenantDataSourceById(dataSourceId);
  if (!option) {
    return commonDefaultFields;
  }

  return fieldMapBySlug[option.dataSourceSlug] ?? commonDefaultFields;
}

export function getTemplatesByTenantId(tenantId: string): TenantTemplateOption[] {
  return tenantTemplateOptions
    .filter((templateOption) => templateOption.tenantId === tenantId)
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function findTenantTemplateById(templateId: string): TenantTemplateOption | undefined {
  return tenantTemplateOptions.find((templateOption) => templateOption.templateId === templateId);
}

export function getTemplateVariablesByTemplateId(templateId: string): TenantTemplateVariableOption[] {
  const templateOption = findTenantTemplateById(templateId);
  if (!templateOption) {
    return [];
  }

  return templateOption.variables;
}

function renderTemplateText(template: string, values: Record<string, unknown>): string {
  return template.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_matched, key: string) => {
    const value = values[key];
    if (value === null || value === undefined) {
      return "";
    }

    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }

    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  });
}

export function renderTenantTemplateById(
  templateId: string,
  values: Record<string, unknown>
): { subject: string | null; body: string } | null {
  const templateOption = findTenantTemplateById(templateId);
  if (!templateOption) {
    return null;
  }

  const subject = templateOption.subjectTemplate
    ? renderTemplateText(templateOption.subjectTemplate, values)
    : null;
  const body = renderTemplateText(templateOption.bodyTemplate, values);

  return {
    subject,
    body
  };
}
