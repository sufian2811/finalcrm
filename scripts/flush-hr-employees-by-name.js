const fs = require("node:fs");
const path = require("node:path");
const { createClient } = require("@supabase/supabase-js");

const BUCKET = "hr-employee-documents";
const names = process.argv.slice(2).map((name) => name.trim().toLowerCase()).filter(Boolean);

function loadEnv() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env file not found.");
  }

  const env = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

function matchesTargetName(fullName) {
  const normalized = fullName.toLowerCase();
  return names.some((target) => normalized.includes(target));
}

function salaryRecordFilter(namesList, employeeIds) {
  return [
    employeeIds.length > 0 ? `hr_employee_id.in.(${employeeIds.join(",")})` : null,
    ...namesList.map((name) => `employee_name.ilike.%${name}%`),
  ]
    .filter(Boolean)
    .join(",");
}

async function main() {
  if (names.length === 0) {
    throw new Error("Usage: node scripts/flush-hr-employees-by-name.js <name> [name...]");
  }

  const env = loadEnv();
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: employees, error: employeesError } = await supabase
    .from("hr_employees")
    .select("id,full_name,offer_letter_path,signed_document_path");

  if (employeesError) {
    throw new Error(`Failed to fetch employees: ${employeesError.message}`);
  }

  const targets = (employees ?? []).filter((employee) => matchesTargetName(employee.full_name));
  const employeeIds = targets.map((employee) => employee.id);
  const salaryFilter = salaryRecordFilter(names, employeeIds);

  const { data: salaryRecordsToDelete, error: salaryRecordsFetchError } = await supabase
    .from("salary_records")
    .select("id,employee_name,hr_employee_id")
    .or(salaryFilter);

  if (salaryRecordsFetchError) {
    throw new Error(`Failed to fetch salary records: ${salaryRecordsFetchError.message}`);
  }

  if (targets.length === 0 && (salaryRecordsToDelete ?? []).length === 0) {
    console.log(`No employees or salary records matched: ${names.join(", ")}`);
    console.log(
      "Existing employees:",
      (employees ?? []).map((employee) => employee.full_name).join(", ") || "(none)",
    );
    return;
  }

  if (targets.length > 0) {
    console.log(`Matched ${targets.length} employee(s):`);
    for (const employee of targets) {
      console.log(`  - ${employee.full_name} (${employee.id})`);
    }
  }

  if ((salaryRecordsToDelete ?? []).length > 0) {
    console.log("Matched salary record(s):");
    for (const record of salaryRecordsToDelete ?? []) {
      console.log(`  - ${record.employee_name} (${record.id})`);
    }
  }

  let salarySlipCount = 0;
  if (employeeIds.length > 0) {
    const { count, error: salarySlipError } = await supabase
      .from("hr_salary_slips")
      .delete({ count: "exact" })
      .in("hr_employee_id", employeeIds);

    if (salarySlipError && !salarySlipError.message.includes("does not exist")) {
      throw new Error(`Failed to delete salary slips: ${salarySlipError.message}`);
    }

    salarySlipCount = count ?? 0;
  }

  let onboardingDocuments = [];
  if (employeeIds.length > 0) {
    const { data, error: onboardingDocsError } = await supabase
      .from("hr_employee_documents")
      .select("file_path")
      .in("employee_id", employeeIds);

    if (onboardingDocsError && !onboardingDocsError.message.includes("does not exist")) {
      throw new Error(`Failed to fetch onboarding documents: ${onboardingDocsError.message}`);
    }

    onboardingDocuments = data ?? [];
  }

  const { count: salaryRecordCount, error: salaryRecordError } = await supabase
    .from("salary_records")
    .delete({ count: "exact" })
    .or(salaryFilter);

  if (salaryRecordError) {
    throw new Error(`Failed to delete salary records: ${salaryRecordError.message}`);
  }

  let employeeDeleteCount = 0;
  if (employeeIds.length > 0) {
    const { error: employeeDeleteError, count } = await supabase
      .from("hr_employees")
      .delete({ count: "exact" })
      .in("id", employeeIds);

    if (employeeDeleteError) {
      throw new Error(`Failed to delete employees: ${employeeDeleteError.message}`);
    }

    employeeDeleteCount = count ?? 0;
  }

  const storagePaths = [];
  for (const employee of targets) {
    if (employee.offer_letter_path) storagePaths.push(employee.offer_letter_path);
    if (employee.signed_document_path) storagePaths.push(employee.signed_document_path);
  }
  for (const document of onboardingDocuments) {
    if (document.file_path) storagePaths.push(document.file_path);
  }

  if (storagePaths.length > 0) {
    const { error: storageError } = await supabase.storage.from(BUCKET).remove(storagePaths);
    if (storageError) {
      throw new Error(`Failed to delete storage files: ${storageError.message}`);
    }
  }

  console.log(`Deleted ${employeeDeleteCount} employee row(s).`);
  console.log(`Deleted ${salaryRecordCount ?? 0} salary record(s).`);
  console.log(`Deleted ${salarySlipCount} salary slip(s).`);
  console.log(`Removed ${storagePaths.length} storage file(s).`);
  console.log("Selected employee flush complete.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
