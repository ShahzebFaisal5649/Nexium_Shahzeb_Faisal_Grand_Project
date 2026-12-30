import Link from "next/link";
import { HeroDesk, LandingBoard, LandingThreads, ScoreChecker } from "@/components/landing";
import { Logo } from "@/components/Logo";
import { Reveal } from "@/components/reveal";
import { ReorderScene } from "@/components/scenes";

const STEPS = [
  ["Bring your resume", "Upload a PDF, Word or text file, or write it here. Headings such as Experience and Skills are read automatically."],
  ["Paste the job advert", "The score shows which required and nice-to-have skills you cover, which are missing and how the page reads to screening software."],
  ["Tailor, then check", "Relevant bullets and skills move up. Every changed line is marked, and nothing you did not write is claimed."],
  ["Send and follow through", "Export a clean PDF, draft the cover letter, and keep the application on a board with its dates and notes."],
] as const;

const TOOLS = [
  ["Resume library", "A base resume and a tailored version for each job, earlier drafts, three PDF layouts and read-only links that can expire and count their openings."],
  ["Line coach", "Each bullet is checked for a clear opening, a real number and a readable length, with what to change."],
  ["Achievement bank", "Keep your best lines in one place. The ones that answer an advert are offered while you tailor."],
  ["Cover letters", "A first draft in three tones, built from your own bullet points and saved next to the application."],
  ["Application board", "Drag jobs from saved to offer. Follow-up dates and interviews surface as reminders inside the app."],
  ["Offer comparison", "Type in the terms of each offer and see them side by side, with the date each needs an answer."],
  ["Follow-up messages", "A short draft after you apply or interview, filled from the application. Copy it, send it yourself and log it."],
  ["Planner", "Tasks, interviews and follow-ups on one calendar, with a file you can add to your own calendar app."],
  ["Interview preparation", "Likely questions from the advert, marked by whether your resume backs them up, with room for answers."],
  ["Insights", "How far your applications get, how long replies take, a weekly goal and which saved job fits best."],
  ["Your data", "Export everything as JSON or CSV, or delete your account and all of it in one step."],
] as const;

const QUESTIONS = [
  ["Will a higher score get me the job?", "No score can promise that. It measures how many of the advert's skills and repeated words your resume shows, plus basic layout checks. Real screening software differs from company to company."],
  ["Does tailoring add skills I do not have?", "No. The built-in engine only reorders your own lines and adds one summary sentence naming skills already on the page. If this server uses Google Gemini, a draft that mentions a new skill or number is thrown away."],
  ["Where is my data kept?", "In your account on the server. The score checker on this page is the exception: it runs in your browser and saves nothing."],
  ["Do you email me?", "No. Reminders show inside the app. To reset a forgotten password you use the recovery code shown when you sign up. You can make a new one in Settings."],
] as const;

export default function Home() {
  return (
    <>
      <header className="masthead">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-6" aria-label="Site">
          <a href="#how" className="hidden text-sm font-semibold text-muted hover:text-ink md:block">How it works</a>
          <a href="#check" className="hidden text-sm font-semibold text-muted hover:text-ink md:block">Check a score</a>
          <a href="#tools" className="hidden text-sm font-semibold text-muted hover:text-ink md:block">Features</a>
          <Link href="/signin" className="btn btn-sm whitespace-nowrap hover:bg-sunk">Sign in</Link>
          <Link href="/signin?new=1" className="btn-accent btn-sm whitespace-nowrap"><span>Create<span className="hidden sm:inline"> account</span></span></Link>
        </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-8">
          <div className="stagger">
            <h1 className="text-5xl leading-[1.02] sm:text-[4.1rem]">
              Cut your resume to <em className="relative inline-block">
                fit the job.
                <svg viewBox="0 0 300 20" preserveAspectRatio="none" className="stitch absolute -bottom-2 left-0 h-3 w-full" aria-hidden>
                  <path d="M2 14C60 2 130 20 190 9s80-6 108 0" fill="none" stroke="#c8235f" strokeWidth="3" />
                </svg>
              </em>
            </h1>
            <p className="mt-7 max-w-md text-lg text-muted">
              Match it against the advert, bring the right experience to the top, and keep track of every application. Nothing is made up on your behalf.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signin?new=1" className="btn-primary px-6 py-3 text-base">Create a free account</Link>
              <a href="#check" className="btn-ghost px-6 py-3 text-base">Score a resume now</a>
            </div>
          </div>
          <HeroDesk />
        </section>

        <section id="how" className="border-y border-rule bg-card">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <Reveal><h2 className="max-w-xl text-4xl">From one resume to the right one for each job</h2></Reveal>
            <ol className="mt-10 grid gap-x-10 md:grid-cols-2">
              {STEPS.map(([title, text], i) => (
                <li key={title}>
                  <Reveal delay={(i % 2) * 90} className="flex gap-5 border-t border-ink py-6">
                    <span className="font-display text-4xl italic text-brand-600" aria-hidden>{i + 1}</span>
                    <div>
                      <h3 className="text-2xl">{title}</h3>
                      <p className="mt-1 text-muted">{text}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
          <Reveal>
            <h2 className="text-4xl">See what connects and what does not</h2>
            <p className="mt-4 text-muted">
              Every skill the advert names becomes a thread. Where your resume shows it, the thread ties the two pages together. Where it does not, it hangs loose.
            </p>
            <p className="mt-3 text-sm text-muted">Point at a skill to follow its thread.</p>
          </Reveal>
          <LandingThreads />
        </section>

        <section className="border-y border-rule bg-card">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-16 lg:grid-cols-2">
            <Reveal>
              <h2 className="text-4xl">The same experience, in the order that matters</h2>
              <p className="mt-4 max-w-md text-muted">
                A reader gives the top of the page the most attention. Tailoring lifts the lines that answer the advert and leaves every word of them as you wrote it.
              </p>
              <p className="mt-3 text-sm text-muted">Scroll and watch the page re-cut itself for a React and PostgreSQL role.</p>
            </Reveal>
            <ReorderScene />
          </div>
        </section>

        <section id="check" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-20">
          <Reveal>
            <h2 className="text-4xl">Score a resume against a job</h2>
            <p className="mt-3 max-w-xl text-muted">This runs entirely in your browser. Nothing you paste here is sent or saved.</p>
          </Reveal>
          <ScoreChecker />
        </section>

        <section className="border-t border-rule bg-sunk">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <Reveal>
              <h2 className="text-4xl">Every application, where it stands</h2>
              <p className="mt-3 max-w-xl text-muted">Each job is a card in the tray for its stage. These trays hold example jobs.</p>
            </Reveal>
            <LandingBoard />
          </div>
        </section>

        <section id="tools" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-20">
          <Reveal><h2 className="text-4xl">What is in the workshop</h2></Reveal>
          <dl className="mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map(([title, text], i) => (
              <Reveal key={title} delay={(i % 3) * 80} className="border-t border-ink/70 py-5">
                <dt className="font-display text-2xl">{title}</dt>
                <dd className="mt-1 text-muted">{text}</dd>
              </Reveal>
            ))}
          </dl>
        </section>

        <section className="mx-auto max-w-3xl px-5 pb-20">
          <h2 className="text-3xl">Fair questions</h2>
          <div className="mt-6 border-t border-ink">
            {QUESTIONS.map(([q, a]) => (
              <details key={q} className="group border-b border-rule">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold">
                  {q}
                  <span aria-hidden className="text-xl text-brand-600 transition group-open:rotate-45">+</span>
                </summary>
                <p className="pop pb-5 text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-ink text-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-12">
          <div>
            <h2 className="text-3xl">Your next application, cut to fit.</h2>
            <p className="mt-1 text-sm text-ink-300">Free to use. No card needed.</p>
          </div>
          <Link href="/signin?new=1" className="btn bg-paper px-6 py-3 text-ink hover:bg-white">Create a free account</Link>
        </div>
      </footer>
    </>
  );
}
