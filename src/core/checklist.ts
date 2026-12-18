/**
 * @module core/checklist
 * The fixed decision checklists. Missing items come only from here, never
 * from the model, so an unmentioned decision always reads "To be confirmed".
 */
import type { DecisionId, ProjectType } from './types';

/** Static description of one checklist decision. */
export interface DecisionInfo {
  readonly id: DecisionId;
  readonly title: string;
  /** Lower = more rework if left open; drives question order. */
  readonly risk: number;
  /** Question asked when nothing was said about this decision. */
  readonly missingQuestion: string;
  /** Question asked when the client's wording was vague. */
  readonly unclearQuestion: (quote: string) => string;
}

const MENTIONED = 'You mentioned';
const SAID = 'You said';
const ask = (prefix: string, suffix: string) => (quote: string) => `${prefix} "${quote}" ${suffix}`;

/** Every decision, in brief order. */
export const DECISIONS: Readonly<Record<DecisionId, DecisionInfo>> = {
  deliverable: {
    id: 'deliverable',
    title: 'Deliverable',
    risk: 1,
    missingQuestion: 'What exactly should be delivered at the end?',
    unclearQuestion: ask(MENTIONED, '— what exactly should be delivered?'),
  },
  features: {
    id: 'features',
    title: 'Features / scope',
    risk: 2,
    missingQuestion: 'Which features must it have at launch?',
    unclearQuestion: ask(MENTIONED, '— how exactly should this work?'),
  },
  pages: {
    id: 'pages',
    title: 'Pages / screens',
    risk: 4,
    missingQuestion: 'Which pages or screens are needed (for example Home, About, Contact)?',
    unclearQuestion: ask(MENTIONED, '— which pages or screens does that mean?'),
  },
  deadline: {
    id: 'deadline',
    title: 'Deadline',
    risk: 3,
    missingQuestion: 'What is the target launch or delivery date?',
    unclearQuestion: ask(SAID, '— which exact date do you need it by?'),
  },
  budget: {
    id: 'budget',
    title: 'Budget',
    risk: 3,
    missingQuestion: 'What budget range do you have in mind?',
    unclearQuestion: ask(SAID, '— what is your maximum budget in ₹?'),
  },
  content: {
    id: 'content',
    title: 'Content & inputs owner',
    risk: 5,
    missingQuestion: 'Who will provide the text, images and other content?',
    unclearQuestion: ask(MENTIONED, '— who provides this content, and when?'),
  },
  hosting: {
    id: 'hosting',
    title: 'Hosting & domain',
    risk: 6,
    missingQuestion: 'Do you already have a domain and hosting, or should we arrange them?',
    unclearQuestion: ask(MENTIONED, '— which domain or hosting do you mean?'),
  },
  done: {
    id: 'done',
    title: 'Definition of done',
    risk: 5,
    missingQuestion: 'What has to be true for you to call the project done and approve it?',
    unclearQuestion: ask(SAID, '— how will we both know it is finished?'),
  },
  revisions: {
    id: 'revisions',
    title: 'Revisions & changes',
    risk: 4,
    missingQuestion: 'How many rounds of changes are included, and what counts as new work?',
    unclearQuestion: ask(SAID, '— how many rounds of changes does that include?'),
  },
  style: {
    id: 'style',
    title: 'Design style',
    risk: 7,
    missingQuestion: 'Can you share 1–2 examples whose look you like?',
    unclearQuestion: ask(SAID, '— can you share 1–2 examples of what that looks like to you?'),
  },
};

/** 10 decisions for websites, apps and software. */
export const WEB_CHECKLIST: readonly DecisionId[] = [
  'deliverable',
  'features',
  'pages',
  'content',
  'deadline',
  'budget',
  'hosting',
  'style',
  'revisions',
  'done',
];

/** 7 decisions for any other project (design, video, writing, automation). */
export const GENERAL_CHECKLIST: readonly DecisionId[] = [
  'deliverable',
  'features',
  'content',
  'deadline',
  'budget',
  'revisions',
  'done',
];

const WEB_WORDS = [
  'website',
  'web site',
  'site',
  'web app',
  'webapp',
  'app',
  'landing page',
  'portal',
  'ecommerce',
  'e-commerce',
  'online store',
  'online shop',
  'dashboard',
  'software',
  'platform',
  'saas',
  'android',
  'ios',
  'wordpress',
  'shopify',
  'web page',
  'webpage',
  'homepage',
  'pages',
  'page',
  'store',
  'shop',
  'domain',
  'hosting',
];
const WEB_PATTERN = new RegExp(String.raw`\b(?:${WEB_WORDS.join('|')})\b`, 'i');
const INDIC_WEB_PATTERN = /वेबसाइट|ऐप|पेज/;
const PRINT_ONLY = /\b(?:brochure|flyer|poster|magazine|booklet|print-ready)\b/i;
const STRONG_WEB =
  /\b(?:website|web site|web app|webapp|landing page|domain|hosting|online store|online shop|ecommerce|e-commerce|portal|wordpress|shopify|saas)\b/i;

/** Chooses the checklist from the request text (web unless nothing web-like is mentioned). */
export function detectProjectType(request: string): ProjectType {
  if (PRINT_ONLY.test(request) && !STRONG_WEB.test(request)) return 'general';
  return WEB_PATTERN.test(request) || INDIC_WEB_PATTERN.test(request) ? 'web' : 'general';
}

/** Returns the decisions to check for a project type. */
export function checklistFor(type: ProjectType): readonly DecisionId[] {
  return type === 'web' ? WEB_CHECKLIST : GENERAL_CHECKLIST;
}
