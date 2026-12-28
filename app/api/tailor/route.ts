import { z } from "zod";
import { fail, guard } from "@/lib/api";
import { tailor } from "@/lib/gemini";
import { LIMITS } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const body = z.object({
  resume: z.string().trim().min(1, "Choose a resume.").max(LIMITS.resume, "The resume is too long."),
  jobDescription: z
    .string()
    .trim()
    .min(30, "Paste the full job description (at least 30 characters).")
    .max(LIMITS.jobDescription, "The job description is too long."),
  role: z.string().trim().max(LIMITS.title).default(""),
  company: z.string().trim().max(LIMITS.title).default(""),
});

export async function POST(request: Request) {
  const refused = await guard(request, "tailor");
  if (refused) return refused;

  if (Number(request.headers.get("content-length") ?? 0) > 200_000) return fail(413, "Request too large.");
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? "Invalid request.");

  return Response.json(await tailor(parsed.data));
}
