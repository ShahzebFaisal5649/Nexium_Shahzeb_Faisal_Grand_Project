// Tailoring and file reading. Both cost server time, so both need an account and are limited.
import { z } from "zod";
import { ExtractError, extractResumeText } from "../extract";
import { tailor } from "../gemini";
import { LIMITS } from "../types";
import { fail, parse, rateLimit } from "./http";
import type { Route } from "./router";

const tailorInput = z.object({
  resume: z.string().trim().min(1, "Choose a resume.").max(LIMITS.resume, "The resume is too long."),
  jobDescription: z
    .string()
    .trim()
    .min(30, "Paste the full job description (at least 30 characters).")
    .max(LIMITS.jobDescription, "The job description is too long."),
  role: z.string().trim().max(LIMITS.title).default(""),
  company: z.string().trim().max(LIMITS.title).default(""),
});

export const toolRoutes: Route[] = [
  {
    method: "POST",
    path: "tailor",
    async handler(ctx) {
      await rateLimit(ctx.db, `tailor:${ctx.userId}`, 30, 600);
      return tailor(parse(tailorInput, ctx.body));
    },
  },
  {
    method: "POST",
    path: "extract",
    raw: true,
    async handler(ctx) {
      await rateLimit(ctx.db, `extract:${ctx.userId}`, 20, 600);
      // Checked before the body is read; the margin covers the multipart wrapper.
      if (Number(ctx.request.headers.get("content-length") ?? 0) > LIMITS.uploadBytes + 10_000) fail(413, "Files can be up to 2 MB.");
      const form = await ctx.request.formData().catch(() => null);
      const file = form?.get("file");
      if (!(file instanceof File)) return fail(400, "No file was sent.");
      if (file.size > LIMITS.uploadBytes) fail(413, "Files can be up to 2 MB.");
      try {
        return { text: await extractResumeText(file.name, new Uint8Array(await file.arrayBuffer())) };
      } catch (error) {
        if (error instanceof ExtractError) return fail(422, error.message);
        throw error;
      }
    },
  },
];
