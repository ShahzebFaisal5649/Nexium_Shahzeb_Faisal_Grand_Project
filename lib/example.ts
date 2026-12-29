// Contents for the "Add example data" button in an empty workspace. All names are fictional.
import { analyze } from "./analyze";

export const EXAMPLE_RESUME = `Alex Rivera
alex.rivera@example.com | +1 555 0142 678 | Austin, TX

SUMMARY
Full-stack developer with three years of experience building web applications for small product teams.

EXPERIENCE
Software Developer, Northwind Labs (2023 - present)
- Wrote internal documentation and ran onboarding sessions for two new starters.
- Built a customer dashboard in React and TypeScript used by 1,200 accounts.
- Cut API response times by 40% by adding PostgreSQL indexes and Redis caching.
- Set up GitHub Actions pipelines that run tests on every pull request.

Junior Developer, Bluepeak Studio (2022 - 2023)
- Maintained marketing sites in HTML and CSS.
- Created REST APIs with Node.js and Express for a booking product.

SKILLS
Languages: Python, SQL, JavaScript, TypeScript
Tools: Figma, Git, Docker, React, Node.js, PostgreSQL, Redis

EDUCATION
BSc Computer Science, Riverside State University, 2022`;

export const EXAMPLE_JOB = `We are hiring a Full-Stack Developer to build our analytics dashboard.

Requirements:
- Strong React and TypeScript
- Node.js and REST APIs
- PostgreSQL and Docker
- Experience with AWS and CI/CD pipelines

Nice to have:
- GraphQL
- Kubernetes

You will ship dashboard features with a small product team, improve dashboard performance and work closely with customers.`;

export const EXAMPLE_ROLE = "Full-Stack Developer";
export const EXAMPLE_COMPANY = "Lumen Analytics";

export function exampleData(now = new Date()) {
  const day = (offset: number) => new Date(now.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  const jobs = [
    ["Lumen Analytics", "Full-Stack Developer", "interview", EXAMPLE_JOB, "Remote"],
    ["Harbor Labs", "Frontend Developer", "applied", "Requirements:\n- React, TypeScript and CSS\n- Accessibility and Jest\n\nNice to have:\n- Next.js", "Austin, TX"],
    ["Cedar Health", "Backend Developer", "applied", "Requirements:\n- Python and PostgreSQL\n- REST APIs, Docker and AWS\n- CI/CD", "Hybrid, Denver"],
    ["Quarry Systems", "Platform Engineer", "saved", "Requirements:\n- Kubernetes, Terraform and Linux\n- AWS\n- Python", "Remote"],
    ["Field & Co", "Web Developer", "offer", "Requirements:\n- JavaScript, HTML and CSS\n- Node.js and Git", "Dallas, TX"],
    ["Orbit Freight", "Software Engineer", "rejected", "Requirements:\n- Java and Spring Boot\n- Kafka and Microservices", "Houston, TX"],
  ] as const;
  return {
    resumes: [{ id: "base", title: "Alex Rivera, general", content: EXAMPLE_RESUME }],
    applications: jobs.map(([company, role, status, jobDescription, location], i) => ({
      id: `a${i}`,
      company,
      role,
      status,
      jobDescription,
      location,
      resumeId: "base",
      matchScore: analyze(EXAMPLE_RESUME, jobDescription).score,
      appliedOn: status === "saved" ? null : day(-4 - i * 3),
      followUpOn: status === "applied" ? day(i === 1 ? 0 : 3) : null,
      interviewAt: status === "interview" ? `${day(3)}T15:00:00.000Z` : null,
      offer: status === "offer"
        ? { currency: "USD", base: 92_000, bonus: 5_000, leaveDays: 20, startOn: day(30), replyBy: day(5), note: "Two office days a week." }
        : null,
    })),
    letters: [],
    tasks: [
      { title: "Prepare two examples about API performance", dueOn: day(2), applicationId: "a0" },
      { title: "Send a thank-you note after the call", dueOn: day(4), applicationId: "a0" },
      { title: "Read the job advert again and tailor the resume", dueOn: day(1), applicationId: "a3" },
    ],
    bullets: [
      { text: "Moved deployments to AWS with a CI/CD pipeline, taking releases from weekly to daily.", tag: "Delivery" },
      { text: "Added GraphQL queries for the reporting screens, cutting page requests from 9 to 2.", tag: "API" },
      { text: "Containerised three services with Docker so a new starter could run the product with one command.", tag: "Tooling" },
    ],
  };
}
