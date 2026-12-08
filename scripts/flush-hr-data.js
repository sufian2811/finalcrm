const fs = require("node:fs");
const path = require("node:path");
const { createClient } = require("@supabase/supabase-js");

const BUCKET = "hr-employee-documents";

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

async function countRows(supabase, table) {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true });
  if (error) {
    if (error.message.includes("does not exist")) {
      return null;
    }
    throw new Error(`Failed to count ${table}: ${error.message}`);
  }
  return count ?? 0;
}

async function deleteAllRows(supabase, table) {
  const { error, count } = await supabase.from(table).delete({ count: "exact" }).not("id", "is", null);
  if (error) {
    if (error.message.includes("does not exist")) {
      return null;
    }
    throw new Error(`Failed to delete from ${table}: ${error.message}`);
  }
  return count ?? 0;
}

async function listAllStoragePaths(supabase, prefix = "") {
  const paths = [];
  const { data, error } = await supabase.storage.from(BUCKET).list(prefix, {
    limit: 1000,
    sortBy: { column: "name", order: "asc" },
  });

  if (error) {
    throw new Error(`Failed to list storage at "${prefix}": ${error.message}`);
  }

  for (const item of data ?? []) {
    const itemPath = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.id) {
      paths.push(itemPath);
      continue;
    }
    paths.push(...(await listAllStoragePaths(supabase, itemPath)));
  }

  return paths;
}

async function main() {
  const env = loadEnv();
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log("HR dashboard flush — clearing employees, salaries, slips, and documents...\n");

  const before = {
    employees: await countRows(supabase, "hr_employees"),
    salaryRecords: await countRows(supabase, "salary_records"),
    salarySlips: await countRows(supabase, "hr_salary_slips"),
    onboardingDocs: await countRows(supabase, "hr_employee_documents"),
  };

  console.log("Before:");
  console.log(`  Employees:          ${before.employees ?? "n/a"}`);
  console.log(`  Salary records:     ${before.salaryRecords ?? "n/a"}`);
  console.log(`  Salary slips:       ${before.salarySlips ?? "n/a"}`);
  console.log(`  Onboarding docs:    ${before.onboardingDocs ?? "n/a"}`);

  const deletedSalarySlips = await deleteAllRows(supabase, "hr_salary_slips");
  if (deletedSalarySlips !== null) {
    console.log(`\nDeleted ${deletedSalarySlips} salary slip(s).`);
  }

  const deletedOnboardingDocs = await deleteAllRows(supabase, "hr_employee_documents");
  if (deletedOnboardingDocs !== null) {
    console.log(`Deleted ${deletedOnboardingDocs} onboarding document row(s).`);
  }

  const deletedSalaryRecords = await deleteAllRows(supabase, "salary_records");
  if (deletedSalaryRecords === null) {
    throw new Error("Failed to delete salary records.");
  }
  console.log(`Deleted ${deletedSalaryRecords} salary record(s).`);

  const deletedEmployees = await deleteAllRows(supabase, "hr_employees");
  if (deletedEmployees === null) {
    throw new Error("Failed to delete HR employees.");
  }
  console.log(`Deleted ${deletedEmployees} employee row(s).`);

  const storagePaths = await listAllStoragePaths(supabase);
  if (storagePaths.length > 0) {
    const chunkSize = 100;
    let removed = 0;
    for (let i = 0; i < storagePaths.length; i += chunkSize) {
      const chunk = storagePaths.slice(i, i + chunkSize);
      const { error: storageError } = await supabase.storage.from(BUCKET).remove(chunk);
      if (storageError) {
        throw new Error(`Failed to delete storage files: ${storageError.message}`);
      }
      removed += chunk.length;
    }
    console.log(`Removed ${removed} file(s) from ${BUCKET}.`);
  } else {
    console.log(`No files found in ${BUCKET}.`);
  }

  const after = {
    employees: await countRows(supabase, "hr_employees"),
    salaryRecords: await countRows(supabase, "salary_records"),
    salarySlips: await countRows(supabase, "hr_salary_slips"),
    onboardingDocs: await countRows(supabase, "hr_employee_documents"),
  };

  console.log("\nAfter (HR dashboard should show all zeros):");
  console.log(`  Employees:          ${after.employees ?? 0}`);
  console.log(`  Salary records:     ${after.salaryRecords ?? 0}`);
  console.log(`  Salary slips:       ${after.salarySlips ?? 0}`);
  console.log(`  Onboarding docs:    ${after.onboardingDocs ?? 0}`);
  console.log("\nHR console + dashboard data flush complete.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
