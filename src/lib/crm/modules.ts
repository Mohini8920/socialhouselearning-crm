export type ModuleKey =
  | "leads"
  | "contacts"
  | "companies"
  | "deals"
  | "tasks"
  | "follow_ups"
  | "activities";

export type FieldOption = {
  label: string;
  value: string;
};

export type ModuleField = {
  key: string;
  label: string;
  type: "text" | "email" | "tel" | "textarea" | "select" | "date" | "number" | "relation";
  required?: boolean;
  options?: FieldOption[];
  relation?: "companies" | "contacts" | "leads" | "deals" | "profiles";
};

export type ModuleDefinition = {
  title: string;
  singular: string;
  description: string;
  nameField: string;
  searchColumns: string[];
  fields: ModuleField[];
  columns: Array<{ key: string; label: string }>;
  filterField?: string;
  filterOptions?: FieldOption[];
};

const leadStatuses = [
  { label: "New", value: "new" },
  { label: "Contacted", value: "contacted" },
  { label: "Qualified", value: "qualified" },
  { label: "Converted", value: "converted" },
  { label: "Disqualified", value: "disqualified" },
];

const taskStatuses = [
  { label: "Open", value: "open" },
  { label: "In progress", value: "in_progress" },
  { label: "Completed", value: "completed" },
  { label: "Cancelled", value: "cancelled" },
];

const simpleStatus = [
  { label: "Open", value: "open" },
  { label: "Won", value: "won" },
  { label: "Lost", value: "lost" },
];

export const crmModules: Record<ModuleKey, ModuleDefinition> = {
  leads: {
    title: "Leads",
    singular: "lead",
    description: "Track prospective customers and their progress.",
    nameField: "full_name",
    searchColumns: ["full_name", "email", "phone", "company_name"],
    filterField: "status",
    filterOptions: leadStatuses,
    columns: [
      { key: "full_name", label: "Name" },
      { key: "company_name", label: "Company" },
      { key: "email", label: "Email" },
      { key: "status", label: "Status" },
      { key: "source", label: "Source" },
    ],
    fields: [
      { key: "full_name", label: "Lead name", type: "text", required: true },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "company_name", label: "Company name", type: "text" },
      { key: "company_id", label: "Linked company", type: "relation", relation: "companies" },
      { key: "source", label: "Source", type: "text" },
      { key: "status", label: "Status", type: "select", required: true, options: leadStatuses },
      { key: "assigned_user_id", label: "Assigned employee", type: "relation", relation: "profiles" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  contacts: {
    title: "Contacts",
    singular: "contact",
    description: "Manage people and their company relationships.",
    nameField: "full_name",
    searchColumns: ["full_name", "email", "phone", "job_title"],
    columns: [
      { key: "full_name", label: "Name" },
      { key: "job_title", label: "Job title" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
    ],
    fields: [
      { key: "full_name", label: "Contact name", type: "text", required: true },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "company_id", label: "Company", type: "relation", relation: "companies" },
      { key: "job_title", label: "Job title", type: "text" },
      { key: "address", label: "Address", type: "textarea" },
      { key: "notes", label: "Notes", type: "textarea" },
      { key: "assigned_user_id", label: "Assigned employee", type: "relation", relation: "profiles" },
    ],
  },
  companies: {
    title: "Companies",
    singular: "company",
    description: "Keep company details and relationships in one place.",
    nameField: "name",
    searchColumns: ["name", "industry", "website", "email"],
    columns: [
      { key: "name", label: "Company" },
      { key: "industry", label: "Industry" },
      { key: "website", label: "Website" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
    ],
    fields: [
      { key: "name", label: "Company name", type: "text", required: true },
      { key: "industry", label: "Industry", type: "text" },
      { key: "website", label: "Website", type: "text" },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "address", label: "Address", type: "textarea" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  deals: {
    title: "Deals",
    singular: "deal",
    description: "Manage opportunities, pipeline stages, and outcomes.",
    nameField: "title",
    searchColumns: ["title", "stage"],
    filterField: "status",
    filterOptions: simpleStatus,
    columns: [
      { key: "title", label: "Deal" },
      { key: "value", label: "Value" },
      { key: "stage", label: "Stage" },
      { key: "status", label: "Status" },
      { key: "expected_close_date", label: "Expected close" },
    ],
    fields: [
      { key: "title", label: "Deal title", type: "text", required: true },
      { key: "company_id", label: "Company", type: "relation", relation: "companies" },
      { key: "contact_id", label: "Contact", type: "relation", relation: "contacts" },
      { key: "value", label: "Deal value", type: "number", required: true },
      { key: "stage", label: "Pipeline stage", type: "text", required: true },
      { key: "status", label: "Status", type: "select", required: true, options: simpleStatus },
      { key: "expected_close_date", label: "Expected close date", type: "date" },
      { key: "assigned_user_id", label: "Assigned employee", type: "relation", relation: "profiles" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  tasks: {
    title: "Tasks",
    singular: "task",
    description: "Coordinate work and keep customer follow-through visible.",
    nameField: "title",
    searchColumns: ["title", "description"],
    filterField: "status",
    filterOptions: taskStatuses,
    columns: [
      { key: "title", label: "Task" },
      { key: "status", label: "Status" },
      { key: "priority", label: "Priority" },
      { key: "due_at", label: "Due date" },
    ],
    fields: [
      { key: "title", label: "Task title", type: "text", required: true },
      { key: "description", label: "Description", type: "textarea" },
      { key: "due_at", label: "Due date", type: "date" },
      {
        key: "priority",
        label: "Priority",
        type: "select",
        required: true,
        options: [
          { label: "Low", value: "low" },
          { label: "Medium", value: "medium" },
          { label: "High", value: "high" },
          { label: "Urgent", value: "urgent" },
        ],
      },
      { key: "status", label: "Status", type: "select", required: true, options: taskStatuses },
      { key: "assigned_user_id", label: "Assigned employee", type: "relation", relation: "profiles" },
      { key: "lead_id", label: "Related lead", type: "relation", relation: "leads" },
      { key: "contact_id", label: "Related contact", type: "relation", relation: "contacts" },
      { key: "deal_id", label: "Related deal", type: "relation", relation: "deals" },
    ],
  },
  follow_ups: {
    title: "Follow-ups",
    singular: "follow-up",
    description: "Schedule reminders and monitor pending customer follow-through.",
    nameField: "title",
    searchColumns: ["title", "notes"],
    filterField: "status",
    filterOptions: [
      { label: "Pending", value: "pending" },
      { label: "Completed", value: "completed" },
      { label: "Cancelled", value: "cancelled" },
    ],
    columns: [
      { key: "title", label: "Follow-up" },
      { key: "follow_up_type", label: "Type" },
      { key: "follow_up_at", label: "Due" },
      { key: "status", label: "Status" },
    ],
    fields: [
      { key: "title", label: "Title", type: "text", required: true },
      {
        key: "follow_up_type",
        label: "Follow-up type",
        type: "select",
        required: true,
        options: [
          { label: "Call", value: "call" },
          { label: "Email", value: "email" },
          { label: "Meeting", value: "meeting" },
          { label: "Other", value: "other" },
        ],
      },
      { key: "follow_up_at", label: "Follow-up date", type: "date", required: true },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: [
          { label: "Pending", value: "pending" },
          { label: "Completed", value: "completed" },
          { label: "Cancelled", value: "cancelled" },
        ],
      },
      { key: "assigned_user_id", label: "Assigned employee", type: "relation", relation: "profiles" },
      { key: "lead_id", label: "Related lead", type: "relation", relation: "leads" },
      { key: "contact_id", label: "Related contact", type: "relation", relation: "contacts" },
      { key: "deal_id", label: "Related deal", type: "relation", relation: "deals" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  activities: {
    title: "Activities",
    singular: "activity",
    description: "Review recorded calls, meetings, emails, and notes.",
    nameField: "subject",
    searchColumns: ["subject", "body"],
    columns: [
      { key: "subject", label: "Subject" },
      { key: "activity_type", label: "Type" },
      { key: "occurred_at", label: "Occurred" },
    ],
    fields: [
      {
        key: "activity_type",
        label: "Activity type",
        type: "select",
        required: true,
        options: [
          { label: "Call", value: "call" },
          { label: "Meeting", value: "meeting" },
          { label: "Email", value: "email" },
          { label: "Note", value: "note" },
        ],
      },
      { key: "subject", label: "Subject", type: "text", required: true },
      { key: "body", label: "Notes", type: "textarea" },
      { key: "occurred_at", label: "Activity date", type: "date" },
      { key: "lead_id", label: "Related lead", type: "relation", relation: "leads" },
      { key: "contact_id", label: "Related contact", type: "relation", relation: "contacts" },
      { key: "deal_id", label: "Related deal", type: "relation", relation: "deals" },
    ],
  },
};

export const moduleKeys = Object.keys(crmModules) as ModuleKey[];

export function getModulePath(moduleKey: ModuleKey) {
  return moduleKey === "follow_ups" ? "follow-ups" : moduleKey;
}

export function resolveModulePath(path: string): ModuleKey | null {
  if (path === "follow-ups") {
    return "follow_ups";
  }
  return moduleKeys.find((moduleKey) => moduleKey === path) ?? null;
}
