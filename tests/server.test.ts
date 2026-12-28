import { describe, expect, it, vi } from "vitest";
import { extractResumeText } from "@/lib/extract";
import { tailor } from "@/lib/gemini";
import { buildResumePdf } from "@/lib/pdf";
import { EXAMPLE_JOB as SAMPLE_JOB, EXAMPLE_RESUME as SAMPLE_RESUME } from "@/lib/example";

const input = { resume: SAMPLE_RESUME, jobDescription: SAMPLE_JOB, role: "Developer", company: "Lumen" };
const reply = (content: string) =>
  vi.fn(async () =>
    Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ content, changes: ["x"] }) }] } }] }),
  ) as unknown as typeof fetch;
const env = { GEMINI_API_KEY: "test-key-not-real" } as unknown as NodeJS.ProcessEnv;

describe("gemini", () => {
  it("uses the local engine without a key and makes no request", async () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    expect((await tailor(input, {} as NodeJS.ProcessEnv, fetcher)).engine).toBe("local");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("accepts a faithful draft and sends the key in a header, not the URL", async () => {
    const fetcher = reply(SAMPLE_RESUME);
    expect((await tailor(input, env, fetcher)).engine).toBe("gemini");
    const [url, init] = vi.mocked(fetcher).mock.calls[0]!;
    expect(String(url)).not.toContain("test-key");
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key-not-real");
  });
  it("rejects a draft that invents skills or numbers", async () => {
    const result = await tailor(input, env, reply(`${SAMPLE_RESUME}\n- Ran Kubernetes for 9000 users`));
    expect(result.engine).toBe("local");
    expect(result.notice).toContain("Kubernetes");
    expect(result.notice).toContain("9000");
  });
  it("falls back on API errors", async () => {
    const fetcher = vi.fn(async () => new Response("no", { status: 429 })) as unknown as typeof fetch;
    expect((await tailor(input, env, fetcher)).notice).toContain("429");
  });
});

describe("PDF and upload", () => {
  it("exports a PDF whose text can be read back", async () => {
    const long = `${SAMPLE_RESUME}\n\nPROJECTS\n${"- Built “quoted” tools — 😀 done\n".repeat(80)}`;
    const text = await extractResumeText("a.pdf", await buildResumePdf(long, "Alex"));
    expect(text).toContain("Alex Rivera");
    expect(text).toContain("EXPERIENCE");
    expect(text).toContain('Built "quoted" tools - done');
    expect(text).toContain("alex.rivera@example.com");
  });
  it("rejects disguised and unsupported files", async () => {
    await expect(extractResumeText("a.pdf", new TextEncoder().encode("hi"))).rejects.toThrow("not a valid PDF");
    await expect(extractResumeText("a.exe", new TextEncoder().encode("hi"))).rejects.toThrow("Upload a PDF");
    await expect(extractResumeText("a.txt", new Uint8Array())).rejects.toThrow("No text");
  });
});
