export function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatUaeCurrency(value: number) {
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatAmountForModule(module: string | null | undefined, value: number) {
  return module === "uae" ? formatUaeCurrency(value) : formatCurrency(value);
}

export const ACCOUNT_TRANSACTION_TYPES = [
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
] as const;

/**
 * Ledger entry types. In a ledger, "income" is money sent to an employee who
 * paid for expenses (reimbursement or advance), not company income.
 */
export const LEDGER_ENTRY_TYPES = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Payment to employee" },
] as const;

export function ledgerTypeLabel(value: string) {
  return LEDGER_ENTRY_TYPES.find((type) => type.value === value)?.label ?? labelize(value);
}

export const COMMON_ACCOUNT_NAMES = [
  "Main Office",
  "Petty Cash",
  "Bank - Operations",
  "Bank - Payroll",
  "Commission Account",
  "Marketing",
  "Construction",
] as const;

export const UAE_ACCOUNT_NAMES = [
  "UAE Main Office",
  "Dubai Bank Account",
  "Abu Dhabi Bank Account",
  "Petty Cash - UAE",
  "Abu Dhabi Operations",
  "Sharjah Operations",
  "Commission - UAE",
  "Marketing - UAE",
  "Rent & Utilities - UAE",
  "Travel - UAE",
] as const;

export const OFFICE_TRANSACTION_CATEGORIES = [
  { value: "rent", label: "Rent & Lease" },
  { value: "utilities", label: "Utilities" },
  { value: "salaries", label: "Salaries & Wages" },
  { value: "commission", label: "Commission & Sales" },
  { value: "office", label: "Office Supplies" },
  { value: "travel", label: "Travel & Transport" },
  { value: "marketing", label: "Marketing & Advertising" },
  { value: "maintenance", label: "Maintenance & Repairs" },
  { value: "legal", label: "Legal & Professional" },
  { value: "bank_charges", label: "Bank Charges & Fees" },
  { value: "tax", label: "Tax & Compliance" },
  { value: "client_payment", label: "Client Payment" },
  { value: "refund", label: "Refund" },
  { value: "other", label: "Other" },
] as const;

export const UAE_TRANSACTION_CATEGORIES = [
  { value: "rent", label: "Rent & Lease" },
  { value: "utilities", label: "Utilities (DEWA, Etisalat, etc.)" },
  { value: "salaries", label: "Salaries & Wages" },
  { value: "commission", label: "Commission & Sales" },
  { value: "office", label: "Office Supplies" },
  { value: "travel", label: "Travel & Transport" },
  { value: "marketing", label: "Marketing & Advertising" },
  { value: "maintenance", label: "Maintenance & Repairs" },
  { value: "legal", label: "Legal & PRO Services" },
  { value: "bank_charges", label: "Bank Charges & Fees" },
  { value: "visa", label: "Visa & Immigration" },
  { value: "insurance", label: "Insurance" },
  { value: "client_payment", label: "Client Payment" },
  { value: "refund", label: "Refund" },
  { value: "other", label: "Other" },
] as const;

export const CONSTRUCTION_CATEGORIES = [
  { value: "material", label: "Material" },
  { value: "labor", label: "Labor" },
  { value: "contractor", label: "Contractor" },
  { value: "machinery", label: "Machinery" },
  { value: "miscellaneous", label: "Miscellaneous" },
] as const;

export const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "bank", label: "Bank" },
  { value: "cheque", label: "Cheque" },
  { value: "online", label: "Online" },
] as const;

export const PAID_STATUSES = [
  { value: "paid", label: "Paid" },
  { value: "partial", label: "Partial" },
  { value: "unpaid", label: "Unpaid" },
] as const;

export const accountsFieldClassName =
  "h-10 rounded-lg border-[#CEC8BF] bg-white px-3.5 text-sm shadow-sm w-full";

export const accountsSelectClassName =
  "h-10 w-full appearance-none rounded-lg border border-[#CEC8BF] pl-3.5 pr-10 text-sm bg-white shadow-sm";

export function parseFormString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export function parseFormNumber(formData: FormData, key: string) {
  return Number(formData.get(key));
}

export function moduleLabel(module: string) {
  return module === "uae" ? "Accounts UAE" : "Account Pak";
}

export function labelize(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export const ACCOUNT_TRANSACTION_SELECT =
  "id,transaction_type,amount,account_name,description,category,reference_date,accounts_module,uae_project_id,document_path,document_name,payment_mode,emirate,vendor_name,reference_no,vat_amount,notes,status,approval_note,approved_by,approved_at,created_by,created_at,updated_at";

export type ProjectBalance = {
  project_name: string;
  total_income: number;
  total_expense: number;
  net_balance: number;
};

export function computeProjectBalances(
  entries: Array<{ project_name: string; ledger_type: "income" | "expense"; amount: number }>,
): ProjectBalance[] {
  const map = new Map<string, ProjectBalance>();

  for (const entry of entries) {
    const current = map.get(entry.project_name) ?? {
      project_name: entry.project_name,
      total_income: 0,
      total_expense: 0,
      net_balance: 0,
    };

    if (entry.ledger_type === "income") {
      current.total_income += Number(entry.amount);
    } else {
      current.total_expense += Number(entry.amount);
    }
    current.net_balance = current.total_income - current.total_expense;
    map.set(entry.project_name, current);
  }

  return Array.from(map.values()).sort((a, b) => a.project_name.localeCompare(b.project_name));
}
