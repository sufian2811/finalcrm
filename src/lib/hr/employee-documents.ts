import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "hr-employee-documents";
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function uploadHrEmployeeDocument(file: File, userId: string, folder: string) {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("A document file is required.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("Document must be 10 MB or smaller.");
  }
  if (!ALLOWED_MIME.has(file.type)) {
    throw new Error("Only PDF, JPG, PNG, or WEBP files are allowed.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${userId}/${folder}/${Date.now()}-${safeName}`;
  const adminClient = createAdminClient();
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error } = await adminClient.storage.from(BUCKET).upload(path, buffer, {
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    throw new Error(error.message);
  }

  return { path, name: file.name };
}

export async function getHrEmployeeDocumentSignedUrl(documentPath: string | null | undefined) {
  if (!documentPath) return null;

  const adminClient = createAdminClient();
  const { data, error } = await adminClient.storage
    .from(BUCKET)
    .createSignedUrl(documentPath, 60 * 60);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}

export async function deleteHrEmployeeDocument(documentPath: string | null | undefined) {
  if (!documentPath) return;

  const adminClient = createAdminClient();
  await adminClient.storage.from(BUCKET).remove([documentPath]);
}

export async function buildHrEmployeeDocumentUrlMap(documentPaths: string[]) {
  const uniquePaths = [...new Set(documentPaths.filter(Boolean))];
  const entries = await Promise.all(
    uniquePaths.map(async (path) => [path, await getHrEmployeeDocumentSignedUrl(path)] as const),
  );
  return Object.fromEntries(entries) as Record<string, string | null>;
}
