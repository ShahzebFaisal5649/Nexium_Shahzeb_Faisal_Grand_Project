import { fail, guard } from "@/lib/api";
import { ExtractError, extractResumeText } from "@/lib/extract";
import { LIMITS } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const refused = await guard(request, "extract");
  if (refused) return refused;

  // Checked before the body is read; the margin covers the multipart wrapper.
  if (Number(request.headers.get("content-length") ?? 0) > LIMITS.uploadBytes + 10_000) {
    return fail(413, "Files can be up to 2 MB.");
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail(400, "No file was sent.");
  if (file.size > LIMITS.uploadBytes) return fail(413, "Files can be up to 2 MB.");

  try {
    return Response.json({ text: await extractResumeText(file.name, new Uint8Array(await file.arrayBuffer())) });
  } catch (error) {
    if (error instanceof ExtractError) return fail(422, error.message);
    throw error;
  }
}
