const fs = require("node:fs");
const path = require("node:path");
const { createClient } = require("@supabase/supabase-js");

const BUCKET = "pak-account-documents";
const ACCOUNTS_MODULE = "office";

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

  const { data: transactions, error: fetchError } = await supabase
    .from("account_transactions")
    .select("id,document_path")
    .eq("accounts_module", ACCOUNTS_MODULE);

  if (fetchError) {
    throw new Error(`Failed to fetch Account Pak transactions: ${fetchError.message}`);
  }

  const transactionCount = transactions?.length ?? 0;
  console.log(`Found ${transactionCount} Account Pak transaction(s).`);

  const { error: deleteError, count } = await supabase
    .from("account_transactions")
    .delete({ count: "exact" })
    .eq("accounts_module", ACCOUNTS_MODULE);

  if (deleteError) {
    throw new Error(`Failed to delete Account Pak transactions: ${deleteError.message}`);
  }

  console.log(`Deleted ${count ?? transactionCount} Account Pak transaction row(s).`);

  const storagePaths = await listAllStoragePaths(supabase);
  if (storagePaths.length === 0) {
    console.log("No files found in pak-account-documents bucket.");
    console.log("Account Pak data flush complete.");
    return;
  }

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
  console.log("Account Pak data flush complete.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
