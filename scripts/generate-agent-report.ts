/**
 * Generates the admin agent performance PDF from the command line, using the
 * same library code as /api/admin/reports/agents/pdf.
 *
 *   node --import ./scripts/alias-hook.mjs scripts/generate-agent-report.ts \
 *     --out generated-reports/report.pdf raheel@ssearock.com furrukh@ssearock.com
 *
 * Flags: --summary (skip the per-lead register), --out <path>, --all (every agent).
 */
import fs from "node:fs";
import path from "node:path";
import { buildAgentReportFilename, buildAgentReportPdf } from "@/lib/reports/agent-report-pdf";
import { loadAgentReportData } from "@/lib/reports/agent-report-data";

function loadEnv() {
  const env: Record<string, string> = {};
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return env;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    env[trimmed.slice(0, index).trim()] = trimmed
      .slice(index + 1)
      .trim()
      .replace(/^['"]|['"]$/g, "");
  }
  return env;
}

type Filter = { column: string; operator: string; value: string };

/**
 * Minimal PostgREST query builder with just the surface
 * loadAgentReportData uses, so the CLI needs no Supabase client.
 */
function createRestClient(baseUrl: string, apiKey: string) {
  const request = async (table: string, search: string, range?: [number, number]) => {
    const headers: Record<string, string> = {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
    };
    if (range) {
      headers.Range = `${range[0]}-${range[1]}`;
      headers["Range-Unit"] = "items";
    }

    const response = await fetch(`${baseUrl}/rest/v1/${table}?${search}`, { headers });
    if (!response.ok) {
      const body = await response.text();
      return { data: null, error: { message: `${response.status} ${body.slice(0, 400)}` } };
    }
    return { data: (await response.json()) as unknown[], error: null };
  };

  const quote = (value: unknown) => {
    const text = String(value);
    return /[,."'()\s]/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text;
  };

  const builder = (table: string, columns: string, filters: Filter[], order: string[]) => {
    const search = () => {
      const params = new URLSearchParams();
      params.set("select", columns);
      for (const filter of filters) {
        params.append(filter.column, `${filter.operator}.${filter.value}`);
      }
      if (order.length > 0) {
        params.set("order", order.join(","));
      }
      return params.toString();
    };

    const self = {
      select: (nextColumns: string) => builder(table, nextColumns, filters, order),
      eq: (column: string, value: unknown) =>
        builder(table, columns, [...filters, { column, operator: "eq", value: String(value) }], order),
      in: (column: string, values: unknown[]) =>
        builder(
          table,
          columns,
          [...filters, { column, operator: "in", value: `(${values.map(quote).join(",")})` }],
          order,
        ),
      order: (column: string, options?: { ascending?: boolean }) =>
        builder(table, columns, filters, [
          ...order,
          `${column}.${options?.ascending === false ? "desc" : "asc"}`,
        ]),
      range: (from: number, to: number) => request(table, search(), [from, to]),
      maybeSingle: async () => {
        const result = await request(table, search(), [0, 0]);
        return { data: (result.data?.[0] ?? null) as never, error: result.error };
      },
      then: (
        resolve: (value: Awaited<ReturnType<typeof request>>) => unknown,
        reject?: (reason: unknown) => unknown,
      ) => request(table, search()).then(resolve, reject),
    };

    return self as never;
  };

  return {
    from: (table: string) => builder(table, "*", [], []),
  };
}

async function main() {
  const env = { ...loadEnv(), ...process.env };
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  }

  const argv = process.argv.slice(2);
  const emails: string[] = [];
  let includeLeadRegister = true;
  let outPath = "";

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--summary") includeLeadRegister = false;
    else if (arg === "--all") continue;
    else if (arg === "--out") {
      outPath = argv[index + 1] ?? "";
      index += 1;
    } else if (!arg.startsWith("--")) emails.push(arg);
  }

  const started = Date.now();
  console.log(`Loading report data for ${emails.length > 0 ? emails.join(", ") : "all agents"}...`);

  const data = await loadAgentReportData(createRestClient(supabaseUrl, serviceRoleKey), {
    agentEmails: emails,
    includeLeadRegister,
  });

  for (const agent of data.agents) {
    console.log(
      `  ${agent.profile.email}: ${agent.leads.length} leads, ${agent.statusChanges.length} status changes, ` +
        `${agent.followUpTasks.length} tasks, ${agent.activities.length} activities, ` +
        `${agent.notifications.length} notifications`,
    );
  }
  if (data.missingEmails.length > 0) {
    console.log(`  not found: ${data.missingEmails.join(", ")}`);
  }

  const pdf = await buildAgentReportPdf(data);
  const target = outPath || path.join("generated-reports", buildAgentReportFilename(data));
  fs.mkdirSync(path.dirname(path.resolve(target)), { recursive: true });
  fs.writeFileSync(target, pdf);

  console.log(
    `Wrote ${target} (${(pdf.length / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
