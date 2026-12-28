/** Skill dictionary used for matching. The first entry is the display name, the rest are aliases. */
const DICTIONARY: string[][] = [
  ["JavaScript", "JS"], ["TypeScript"], ["Python"], ["Java"], ["C++"], ["C#"], ["Golang"], ["Rust"],
  ["PHP"], ["Ruby"], ["Swift"], ["Kotlin"], ["Dart"], ["SQL"], ["HTML", "HTML5"], ["CSS", "CSS3"],
  ["React", "React.js", "ReactJS"], ["React Native"], ["Next.js", "NextJS"], ["Vue", "Vue.js"],
  ["Angular"], ["Svelte"], ["Redux"], ["Tailwind CSS", "Tailwind"], ["Bootstrap"],
  ["Node.js", "NodeJS"], ["Express", "Express.js"], ["NestJS"], ["Django"], ["Flask"], ["FastAPI"],
  ["Spring Boot", "Spring"], ["Laravel"], [".NET", "ASP.NET"], ["Flutter"],
  ["REST APIs", "REST API", "RESTful"], ["GraphQL"], ["gRPC"], ["WebSockets", "WebSocket"],
  ["Microservices", "microservice"],
  ["PostgreSQL", "Postgres"], ["MySQL"], ["MongoDB"], ["Redis"], ["SQLite"], ["Elasticsearch"],
  ["Supabase"], ["Firebase"], ["Prisma"], ["Kafka"], ["RabbitMQ"],
  ["AWS", "Amazon Web Services"], ["Azure"], ["GCP", "Google Cloud"], ["Vercel"],
  ["Docker"], ["Kubernetes", "K8s"], ["Terraform"], ["Linux"], ["Nginx"],
  ["CI/CD", "continuous integration", "continuous delivery"], ["GitHub Actions"], ["Jenkins"],
  ["Git", "GitHub", "GitLab"],
  ["Jest"], ["Vitest"], ["Playwright"], ["Cypress"], ["Selenium"], ["Unit testing", "unit tests"],
  ["Machine Learning"], ["Deep Learning"], ["NLP", "Natural Language Processing"],
  ["TensorFlow"], ["PyTorch"], ["scikit-learn"], ["Pandas"], ["NumPy"],
  ["LLMs", "LLM", "large language models"], ["Data Analysis", "data analytics"],
  ["Power BI"], ["Tableau"], ["Excel"], ["Figma"], ["UI/UX", "UX design", "UI design"],
  ["Agile"], ["Scrum"], ["Jira"], ["Accessibility", "WCAG"], ["SEO"],
  ["Project Management"], ["Communication"], ["Leadership"], ["Mentoring"], ["Teamwork", "collaboration"],
  ["Problem Solving", "problem-solving"],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Words that are also everyday English are only matched with their capital letter. */
const CASE_SENSITIVE = new Set(["Excel", "Express", "Swift", "Rust", "Spring", "Dart", "Flask", "JS"]);

const toRegex = (alias: string) =>
  new RegExp(`(?<![A-Za-z0-9])${escape(alias)}(?![A-Za-z0-9+#])`, CASE_SENSITIVE.has(alias) ? "" : "i");

const COMPILED = DICTIONARY.map((aliases) => ({ name: aliases[0]!, patterns: aliases.map(toRegex) }));

export function findSkills(text: string): string[] {
  return COMPILED.filter((s) => s.patterns.some((p) => p.test(text))).map((s) => s.name);
}

export function mentions(text: string, skill: string): boolean {
  const entry = COMPILED.find((s) => s.name === skill);
  return (entry ? entry.patterns : [toRegex(skill)]).some((p) => p.test(text));
}
