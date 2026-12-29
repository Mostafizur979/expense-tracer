import type { TextKey } from '@/i18n';

/** Names of people, companies, projects and technologies are the same in every language. */
export const AUTHOR_NAME = 'Mostafizur Rahman';

export const LINKS = [
  { label: 'GitHub', icon: 'code', url: 'https://github.com/Mostafizur979' },
  { label: 'LinkedIn', icon: 'link', url: 'https://www.linkedin.com/in/mostafizur-rahman-206ba722b' },
] as const;

export const JOB = {
  company: 'Xeon Technology Limited',
  since: '2025',
  points: ['author.job.lead', 'author.job.flows', 'author.job.accounting', 'author.job.tests'],
} as const satisfies { company: string; since: string; points: TextKey[] };

export const PROJECTS: { name: string; text: TextKey; stack: string }[] = [
  { name: 'ERP with Integrated E-Commerce', text: 'author.project.erp', stack: 'Next.js · TypeScript · Tailwind CSS · Django · MySQL · AWS S3' },
  { name: 'MLCodeVerse – Contest Arena', text: 'author.project.contest', stack: 'JavaScript · Django · MySQL' },
  { name: 'E-Commerce Platform', text: 'author.project.shop', stack: 'JavaScript · Django · MySQL' },
  { name: 'Math Solver', text: 'author.project.math', stack: 'JavaScript · Django · MySQL' },
];

export const SKILLS: { title: TextKey; names: string[] }[] = [
  { title: 'author.skill.languages', names: ['TypeScript', 'JavaScript', 'Python', 'Java', 'C', 'C#', 'PHP'] },
  { title: 'author.skill.frontend', names: ['React.js', 'Next.js', 'Tailwind CSS', 'HTML', 'CSS'] },
  { title: 'author.skill.backend', names: ['Django', 'Django REST Framework', 'GraphQL', 'REST APIs', 'MySQL'] },
  { title: 'author.skill.mobile', names: ['React Native', 'Java', 'XML', 'Firebase'] },
  { title: 'author.skill.cloud', names: ['AWS S3', 'DigitalOcean', 'cPanel', 'Linux', 'Selenium', '.NET', 'Git', 'Scrum'] },
];

export const EDUCATION: { title: TextKey; school: string; years: string; result: string }[] = [
  { title: 'author.education.bsc', school: 'Daffodil International University', years: '2021–2025', result: 'CGPA 3.89' },
  { title: 'author.education.hsc', school: 'Agrani School and College', years: '2018–2020', result: 'GPA 5.00' },
  { title: 'author.education.ssc', school: 'Nandanpur High School', years: '2016–2018', result: 'GPA 5.00' },
];

export const AWARDS: { title: TextKey; contest: string; year: string }[] = [
  { title: 'author.award.first', contest: 'Crack The Dataset Contest', year: '2024' },
  { title: 'author.award.third', contest: 'Unlock The Algorithm Contest', year: '2023' },
  { title: 'author.award.sixth', contest: 'Take-Off Programming Contest', year: '2021' },
];
