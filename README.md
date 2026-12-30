# Resume Tailor

See how well your resume matches a job, tailor it without inventing anything, export a clean PDF and follow every application through.

Live: https://resume-tailor-five-rho.vercel.app

![Home](docs/screenshots/home.png)

Full guide with architecture, data model, API and QA results: [docs/ResumeTailor-Documentation.pdf](docs/ResumeTailor-Documentation.pdf).

## Features

**Write**

- **Resume library**: upload PDF, DOCX, TXT or MD (up to 2 MB), edit with a live preview, keep earlier drafts, choose between three PDF layouts, share a read-only link that can expire after 7, 30 or 90 days and shows how often it was opened.
- **Screening checks and line coach**: basic layout checks, and advice on each bullet (clear opening, a real number, readable length).
- **Match score** from required and nice-to-have skills (65%), recurring job keywords (20%) and the screening checks (15%). It is a guide, not a prediction of how a real applicant tracking system will rank you.
- **Honest tailoring**, saved as a version of your base resume with every changed line marked. Without a Gemini key, a rule-based engine only reorders your bullets and skills and adds one summary line. With a key, a Gemini draft that mentions a known skill or a number that is not in your resume is rejected.
- **Achievement bank**: keep your best lines; those that answer an advert are offered while you tailor, and are added only when you choose.
- **Cover letters** in three tones, built from your own bullet points.

**Follow through**

- **Applications** on a drag-and-drop board or list, with history, follow-up dates, interview times, in-app reminders, tasks, interview preparation and a warning when you add the same role twice.
- **Follow-up messages**: a short draft after you apply or interview, or to ask for time on an offer, filled from the application. You send it from your own email; logging it adds a history entry and a follow-up date.
- **Offers**: type in pay, bonus, leave, start date and the date an answer is due, then see offers side by side. Totals are ranked only when the currencies match.
- **Planner**: a month calendar of interviews, follow-ups, offer reply dates and tasks, with a `.ics` file for your own calendar app.
- **Insights**: how far applications get, days to an interview, match score by outcome, a weekly goal and your saved jobs ranked by fit.
- **Dashboard**, search (Ctrl+K), JSON export and import, CSV export, account deletion.

| Dashboard | Tailor |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Tailor](docs/screenshots/tailor.png) |
| ![Planner](docs/screenshots/planner.png) | ![Insights](docs/screenshots/insights.png) |
| ![Offers](docs/screenshots/offers.png) | ![Follow-up message](docs/screenshots/message.png) |

All names and figures in the screenshots are made-up example data.

## Run it locally

Needs Node.js 20 or newer.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Without `DATABASE_URL`, development uses an embedded PGlite database in `.data/`.

To run a production build locally, set `PGLITE_DIR` (for example `.data/pglite`) or `DATABASE_URL`, then `npm run build` and `npm start`.

## Configuration

| Variable | Effect |
| --- | --- |
| `DATABASE_URL` (or `POSTGRES_URL`) | Postgres connection string. Required when deployed: without it the API answers 503. |
| `PGLITE_DIR` | Folder for the embedded database when running a production build locally. |
| `GEMINI_API_KEY` | Optional. Tailoring is written by Gemini. Resume and job text are sent to Google, so check the terms of your key's tier. |
| `GEMINI_MODEL` | Defaults to `gemini-flash-latest`. |

All tables live in the `resume_tailor` schema and are created or upgraded on first use, so the database can be shared with other apps.

## Tests

```bash
npm run lint
npm run build
npm run type-check
npm test
```

59 tests. The API tests run the real handlers against Postgres (PGlite) in memory, including access between two accounts and the upgrade from the earlier database version. CI runs the same steps and `npm audit`.

## Deployment

Import the repository on Vercel and set `DATABASE_URL`. `GEMINI_API_KEY` is optional. No other configuration is needed.

## Security

- Passwords are hashed with scrypt. Session tokens are random, stored hashed and sent in an HttpOnly, SameSite=Lax cookie.
- Every query is scoped to the signed-in user. Requests that change data must come from the same origin with the app's request header.
- Sign-up, sign-in, recovery, tailoring and uploads are rate limited in the database, so limits hold across server instances.
- A content security policy, `X-Frame-Options`, `nosniff` and a strict referrer policy are set on every response.
- Opening a shared link increases a counter; nothing about the reader is stored.
- No email is sent. A forgotten password can only be reset with a recovery code. One is shown at sign-up and after each reset, and a new one can be made in Settings; an account without its code cannot be recovered.

## Limits

- PDF export covers Latin characters only.
- Scanned (image) PDFs cannot be read, and complex multi-column layouts may extract out of order.
- Skill matching uses a built-in list (`lib/skills.ts`), mostly software and data roles.
- The line coach and the message drafts follow fixed rules written for English.
- The share link count includes your own visits.
- Signing up tells you if an email already has an account, and there is no email verification.
