# Resume Tailor

See how well your resume matches a job, tailor it without inventing anything, export a clean PDF and track every application.

![Home](docs/screenshots/home.png)

## Features

- **Accounts** with server-side sessions, password change, one-time recovery codes and account deletion.
- **Resume library**: upload PDF, DOCX, TXT or MD (up to 2 MB), edit with a live preview and screening checks, keep earlier drafts, choose between three PDF layouts, share a read-only link.
- **Match score** from required and nice-to-have skills (65%), recurring job keywords (20%) and basic ATS checks (15%). It is a guide, not a prediction of how a real applicant tracking system will rank you.
- **Honest tailoring**, saved as a version of your base resume, with every changed line marked. With a Gemini key, a draft that mentions a known skill or a number that is not in your resume is rejected. Without a key, or if Gemini fails, a rule-based engine only reorders bullets and skills and adds one summary line.
- **Cover letters** in three tones, built from your own bullet points and saved.
- **Applications** on a drag-and-drop board or list, with history, follow-up dates, interview times, in-app reminders and interview preparation.
- **Dashboard** with your pipeline in 3D, weekly activity and the skills your saved jobs ask for that your resume does not show.
- Search (Ctrl+K), JSON export and import, CSV export.

| Dashboard | Applications |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Applications](docs/screenshots/applications.png) |

## Run it

Needs Node.js 20 or newer.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Without `DATABASE_URL`, development uses an embedded PGlite database in `.data/`.

## Configuration

| Variable | Effect |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Required when deployed: without it the API answers 503. |
| `GEMINI_API_KEY` | Optional. Tailoring is written by Gemini. Resume and job text are sent to Google, so check the terms of your key's tier. |
| `GEMINI_MODEL` | Defaults to `gemini-flash-latest`. |

All tables live in the `resume_tailor` schema and are created on first use, so the database can be shared with other apps.

## Security notes

- Passwords are hashed with scrypt. Session tokens are random, stored hashed, and sent in an HttpOnly, SameSite=Lax cookie.
- Every query is scoped to the signed-in user. Requests that change data must come from the same origin with the app's request header.
- Sign-up, sign-in, recovery, tailoring and uploads are rate limited in the database, so the limits hold across server instances.
- No email is sent. A forgotten password can only be reset with a recovery code created in Settings.

## Development

```bash
npm run lint
npm run build
npm run type-check
npm test
```

The tests run the real API handlers against Postgres (PGlite) in memory. CI runs the same steps.

To run a production build locally, set `PGLITE_DIR` (for example `.data/pglite`) or `DATABASE_URL`, then `npm run build` and `npm start`.

## Deploy

On Vercel, import the repository and set `DATABASE_URL`. No other configuration is needed.

## Limits

- PDF export covers Latin characters only.
- Scanned (image) PDFs cannot be read, and complex multi-column layouts may extract out of order.
- Skill matching uses a built-in list (`lib/skills.ts`), mostly software and data roles.

Planning documents from the original project are in [`docs/`](docs/); they describe ideas that are not all built.
