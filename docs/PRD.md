# Resume Tailor: product requirements

This describes the product as it is built. The earlier plan (magic-link sign-in, cloud AI as a requirement, paid tiers) was not built and has been removed.

## Problem

Sending the same resume to every job hides the relevant experience, and applications are easy to lose track of.

## Who it is for

People applying to several jobs at once, mostly in software and data roles (the skill list is built for these).

## Principles

1. Never claim anything the person did not write.
2. Work without an AI key and without email.
3. Each person sees only their own data.
4. Show figures only when they come from that person's records.

## Requirements

| Area | Requirement |
| --- | --- |
| Accounts | Email and password, sessions, password change, one-time recovery code, delete account. |
| Resumes | Write or upload (PDF, DOCX, TXT, MD up to 2 MB), edit, earlier drafts, three PDF layouts, read-only share link. |
| Match | Score an advert from skills, keywords and screening checks; show what is missing. |
| Tailor | Reorder and summarise existing content; mark every change; optional Gemini with a check for invented skills and numbers. |
| Coach and bank | Advise on each bullet; store achievements; offer relevant ones while tailoring. |
| Cover letters | Draft from the person's own bullets in three tones. |
| Applications | Stages, board and list, history, dates, notes, interview preparation, reminders. |
| Planner | Tasks, month calendar, calendar file export. |
| Insights | Stage funnel, days to interview, match by outcome, weekly goal, saved jobs ranked by fit. |
| Data | JSON export and import, CSV export, delete everything. |

## Quality bar

Usable at 390px and desktop widths, keyboard accessible, respects reduced motion, has a fallback without WebGL.

## Not included

Email or push notifications, job board import, team or recruiter roles, payments, non-Latin PDF export.
