import { findSkills, mentions } from "./skills";

export interface Question {
  question: string;
  /** Why this question is on the list. */
  basis: string;
}

/** Likely interview questions, built from the skills the advert names and whether the resume shows them. */
export function prepQuestions(job: string, resume: string, company: string): Question[] {
  const skills = findSkills(job).slice(0, 10);
  return [
    { question: "Walk me through your background and why it fits this role.", basis: "Asked in most interviews" },
    { question: `Why do you want to work at ${company.trim() || "this company"}?`, basis: "Asked in most interviews" },
    ...skills.map((skill) =>
      mentions(resume, skill)
        ? { question: `Tell me about a time you used ${skill}. What was hard about it?`, basis: "On the advert and on your resume" }
        : { question: `This role uses ${skill}. How would you get up to speed?`, basis: "On the advert, not on your resume" },
    ),
    { question: "Describe a problem you solved that you are proud of.", basis: "Asked in most interviews" },
    { question: "What would you like to ask us?", basis: "Have two questions ready" },
  ];
}
