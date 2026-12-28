# Resume Tailor

Paste a job description, see how well your resume matches it and what is missing, tailor the resume without inventing anything, export an ATS-friendly PDF and track your applications.

![Match score](docs/screenshots/match-score.png)

## Features

- **Match view** (three.js): your resume and the advert side by side, with a thread for each shared skill.
- **Match score** from required and nice-to-have skills (65%), recurring job keywords (20%) and basic ATS checks (15%). It is a guide, not a prediction of how a real applicant tracking system will rank you.
- **Honest tailoring.** With a Gemini key, the draft is rejected if it mentions a known skill or a number that is not in your resume. Without a key, or if Gemini fails, a rule-based engine only reorders bullets and skills and adds one summary line. Always read the result before sending it: the check cannot catch every wording change.
- **Show changes**: new and moved lines marked against your original.
- **Cover letter draft** built from your own bullet points.
- **PDF export**: single column, selectable text, standard headings.
- **Upload** PDF, DOCX, TXT or MD (up to 2 MB).
- **Application tracker** with statuses, notes, filters, search, sorting and CSV export. JSON export and import for backups.

| Home | Applications |
| --- | --- |
| ![Home](docs/screenshots/home.png) | ![Applications](docs/screenshots/applications.png) |

## Run it

Needs Node.js 20 or newer. No account, database or API key is required.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. With no configuration the app runs in **local demo mode**: there is no sign-in and your data stays in the browser. The dashboard can load made-up sample data.

## Optional configuration

Copy `.env.example` to `.env.local`.

| Variable | Effect |
| --- | --- |
| `GEMINI_API_KEY` | Tailoring is written by Gemini. Server only. Resume and job text are sent to Google, so check the terms of your key's tier. |
| `GEMINI_MODEL` | Defaults to `gemini-flash-latest`. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Accounts and cloud storage. Both are needed. |

### Supabase

1. Create a project and run `supabase/migrations/0001_init.sql` in the SQL editor (or `supabase db push`).
2. In Authentication, add `https://your-domain/signin` to the allowed redirect URLs.
3. Set the two public variables. The `service_role` key is never needed; row level security limits each user to their own rows.

## Security notes

- The API routes check the request origin, size and shape, and are rate limited per IP. The limiter is in memory, so it applies per server instance.
- With Supabase configured the API routes require a signed-in user. In demo mode they are open, so do not put a Gemini key on a public demo you are not prepared to share.

## Development

```bash
npm run lint
npm run build
npm run type-check
npm test
```

The tests include the database migration's row level security, run in an in-process Postgres (PGlite) with a stand-in for Supabase Auth. CI runs the same steps.

## Deploy

On Vercel, import the repository and add any of the variables above. No other configuration is needed.

## Limits

- PDF export covers Latin characters only.
- Scanned (image) PDFs cannot be read, and complex multi-column layouts may extract out of order.
- Skill matching uses a built-in list (`lib/skills.ts`), mostly software and data roles.

Planning documents from the original project are in [`docs/`](docs/); they describe ideas that are not all built.
