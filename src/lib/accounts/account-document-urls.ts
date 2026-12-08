import type { AccountsModule } from "@/lib/auth/types";
import { getOfficeDocumentSignedUrl } from "@/lib/accounts/office-documents";
import { getUaeDocumentSignedUrl } from "@/lib/accounts/uae-documents";

export async function getAccountDocumentSignedUrl(
  documentPath: string | null | undefined,
  accountsModule: AccountsModule | null | undefined,
) {
  if (accountsModule === "office") {
    return getOfficeDocumentSignedUrl(documentPath);
  }
  return getUaeDocumentSignedUrl(documentPath);
}

export async function buildAccountDocumentUrlMap(
  items: Array<{ document_path: string | null; accounts_module: AccountsModule | null }>,
) {
  const unique = new Map<string, AccountsModule | null>();
  for (const item of items) {
    if (item.document_path) {
      unique.set(item.document_path, item.accounts_module);
    }
  }

  const entries = await Promise.all(
    [...unique.entries()].map(async ([path, module]) => {
      const url = await getAccountDocumentSignedUrl(path, module);
      return [path, url] as const;
    }),
  );

  return Object.fromEntries(entries) as Record<string, string | null>;
}
