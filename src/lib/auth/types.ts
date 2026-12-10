export type AppRole = "admin" | "agent" | "hr" | "accounts" | "accounts_uae" | "manager";

export type StaffRole = "hr" | "accounts" | "accounts_uae" | "manager";

export type AgentStatus = "active" | "blocked" | "readonly";

export type Profile = {
  id: string;
  email: string;
  display_name?: string | null;
  role: AppRole;
  status: AgentStatus;
  is_primary_admin: boolean;
  created_at: string;
  updated_at: string;
};

export type AdminActionLog = {
  id: string;
  actor_id: string;
  actor_email: string;
  target_user_id: string | null;
  target_email: string | null;
  action_type: string;
  action_payload: Record<string, unknown> | null;
  created_at: string;
};

/** Declaration order matches the `public.lead_status` enum in Postgres. */
export type LeadStatus =
  | "new"
  | "assigned"
  | "ringing"
  | "switched_off"
  | "whatsapp_contacted"
  | "follow_up"
  | "interested"
  | "call_denied"
  | "invalid_number"
  | "closed"
  | "lost";

export type Lead = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  source: string;
  budget: number | null;
  location: string | null;
  area: string | null;
  status: LeadStatus;
  assigned_agent_id: string | null;
  notes: string | null;
  custom_fields: Record<string, unknown>;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type LeadAssignmentRule = {
  id: string;
  name: string;
  area_keyword: string | null;
  source_match: string | null;
  property_type: string | null;
  agent_id: string;
  priority: number;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type LeadAssignmentLog = {
  id: string;
  lead_id: string;
  previous_agent_id: string | null;
  new_agent_id: string;
  assigned_by: string;
  method: "manual" | "round_robin" | "rule" | string;
  notes: string | null;
  created_at: string;
};

export type FollowUpActivityType = "note" | "call" | "message";

export type LeadFollowUpActivity = {
  id: string;
  lead_id: string;
  actor_id: string;
  activity_type: FollowUpActivityType | string;
  content: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type FollowUpTaskStatus = "pending" | "completed" | "missed";

export type FollowUpTask = {
  id: string;
  lead_id: string;
  assigned_agent_id: string | null;
  title: string;
  task_type: "call" | "message" | "meeting" | "follow_up" | string;
  notes: string | null;
  scheduled_for: string;
  due_at: string;
  status: FollowUpTaskStatus | string;
  reminder_enabled: boolean;
  completed_at: string | null;
  reminder_sent_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type AppNotification = {
  id: string;
  user_id: string;
  title: string;
  message: string;
  notification_type: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
};

export type HrEmployeeRegion = "pakistan" | "uae";

export type HrDocumentChecklistItem = {
  submitted: boolean;
  verified: boolean;
};

export type HrEmployeeFormData = {
  employee_info: Record<string, string>;
  personal_info: Record<string, string>;
  region_details: Record<string, string>;
  salary_info?: Record<string, string>;
  education: Array<Record<string, string>>;
  employment_history: Array<Record<string, string>>;
  references: Array<Record<string, string>>;
  documents_checklist: Record<string, HrDocumentChecklistItem>;
  hr_verification: Record<string, string>;
  employee_declaration: Record<string, string>;
};

export type HrEmployeeDocumentStatus = "awaiting_signed_copy" | "signed_complete";

export type HrEmployeeOnboardingDocument = {
  id: string;
  employee_id: string;
  document_type: string;
  document_label: string;
  file_path: string;
  file_name: string;
  created_at: string;
};

export type HrEmployee = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  department: string | null;
  position: string | null;
  designation: string | null;
  company_employee_id: string | null;
  employee_region: HrEmployeeRegion | null;
  join_date: string | null;
  cnic: string | null;
  notes: string | null;
  offer_letter_path: string | null;
  offer_letter_name: string | null;
  signed_document_path: string | null;
  signed_document_name: string | null;
  document_status: HrEmployeeDocumentStatus;
  custom_fields: Record<string, unknown>;
  form_data: HrEmployeeFormData | Record<string, unknown>;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type HrCompanyForm = {
  id: boolean;
  form_title: string;
  form_fields: Array<{ key: string; label: string; required?: boolean }>;
  updated_at: string;
};

export type AccountTransactionType = "expense" | "income";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type AccountsModule = "office" | "uae";

export type PaymentMode = "cash" | "bank" | "cheque" | "online";

export type AccountTransaction = {
  id: string;
  transaction_type: AccountTransactionType;
  amount: number;
  account_name: string | null;
  description: string;
  category: string | null;
  reference_date: string;
  accounts_module: AccountsModule;
  uae_project_id: string | null;
  document_path: string | null;
  document_name: string | null;
  payment_mode: PaymentMode | null;
  emirate: string | null;
  vendor_name: string | null;
  reference_no: string | null;
  vat_amount: number | null;
  notes: string | null;
  status: ApprovalStatus;
  approval_note: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type UaeProject = {
  id: string;
  project_name: string;
  site_location: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type ConstructionLedgerCategory =
  | "material"
  | "labor"
  | "contractor"
  | "machinery"
  | "miscellaneous";

export type PaidStatus = "paid" | "partial" | "unpaid";

export type ConstructionProject = {
  id: string;
  project_name: string;
  site_location: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type ConstructionLedgerEntry = {
  id: string;
  ledger_number: number;
  project_id: string | null;
  project_name: string;
  site_location: string | null;
  ledger_date: string;
  ledger_type: AccountTransactionType;
  category: ConstructionLedgerCategory;
  sub_category: string | null;
  amount: number;
  payment_mode: PaymentMode;
  paid_status: PaidStatus;
  vendor_name: string | null;
  contact_number: string | null;
  reference_invoice_no: string | null;
  description: string | null;
  document_path: string | null;
  document_name: string | null;
  status: ApprovalStatus;
  approval_note: string | null;
  approved_by: string | null;
  approved_at: string | null;
  payee_name?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type LedgerPayee = {
  id: string;
  name: string;
  created_by: string | null;
  created_at: string;
};

export type SalaryStatus = "due" | "ongoing" | "paid";

export type SalaryRecord = {
  id: string;
  employee_name: string;
  hr_employee_id: string | null;
  amount: number;
  salary_status: SalaryStatus;
  period_label: string | null;
  due_date: string | null;
  notes: string | null;
  ledger_project_id?: string | null;
  ledger_entry_id?: string | null;
  hr_name?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type HrSalarySlip = {
  id: string;
  hr_employee_id: string;
  pay_period_month: string;
  income_tax_deduction: number;
  other_deduction: number;
  other_deduction_label: string | null;
  other_bonus?: number;
  other_bonus_label?: string | null;
  other_bonus_mode?: "amount" | "percent";
  other_bonus_percent?: number;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type HrSalarySlipWithEmployee = HrSalarySlip & {
  hr_employees: Pick<HrEmployee, "id" | "full_name" | "employee_region" | "company_employee_id"> | null;
};

export type CrmSettings = {
  id: boolean;
  company_name: string;
  company_email: string | null;
  company_phone: string | null;
  timezone: string;
  address: string | null;
  logo_url: string | null;
  round_robin_enabled: boolean;
  auto_assign_on_lead_create: boolean;
  default_assignment_mode: "manual" | "round_robin" | "rules" | string;
  daily_reminder_hour: number;
  overdue_alerts_enabled: boolean;
  reminder_email_enabled: boolean;
  reminder_in_app_enabled: boolean;
  reminder_whatsapp_enabled: boolean;
  mandatory_transition_notes: boolean;
  close_lost_requires_activity: boolean;
  sla_follow_up_delay_hours: number;
  session_timeout_minutes: number;
  enforce_strong_password: boolean;
  password_rotation_days: number;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};
