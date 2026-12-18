/**
 * @module core/options
 * Fixed option table for Improvement 1: every Unclear item gets a plain reason,
 * a "Builder could read / Client could read" split, and 2–3 concrete choices
 * that drop straight into the client questions. Works in rules-only mode too.
 */
import type { DecisionId, ReviewItem } from './types';
import { HEDGE_REASON } from './verify';

/** Concrete choices and ambiguity explanation for one Unclear item. */
export interface OptionSpec {
  readonly reason: string;
  readonly builderRead: string;
  readonly clientRead: string;
  readonly choices: readonly string[];
}

interface KeywordRule {
  readonly pattern: RegExp;
  readonly spec: OptionSpec;
}

const LATER_PHASE = 'Later phase (not in this price)';

const KEYWORD_SPECS: readonly KeywordRule[] = [
  {
    pattern: /\b(?:order|ordering|booking|book|cart|checkout)\b/i,
    spec: {
      reason: 'Could mean a simple WhatsApp enquiry or full online checkout.',
      builderRead: 'WhatsApp enquiry button',
      clientRead: 'Full online cart + payment gateway',
      choices: ['WhatsApp enquiry only', 'Online form (pay later)', 'Cart + online payment'],
    },
  },
  {
    pattern: /\b(?:blog|gallery|later|maybe)\b/i,
    spec: {
      reason: 'Unclear whether this belongs in version 1 or a later paid phase.',
      builderRead: 'Later phase (out of v1 price)',
      clientRead: 'Included in version 1',
      choices: ['Include in version 1', LATER_PHASE],
    },
  },
  {
    pattern: /\b(?:simple|basic)\b/i,
    spec: {
      reason: '"Simple" could mean a 1-page site or a 5-page site.',
      builderRead: '1 single-scroll page',
      clientRead: '3–5 separate pages',
      choices: ['1 page', '3–5 pages', '5+ pages'],
    },
  },
  {
    pattern: /\b(?:user[- ]?friendly|responsive|seo|fast)\b/i,
    spec: {
      reason: 'Broad quality goal without a concrete target.',
      builderRead: 'Standard mobile-friendly layout',
      clientRead: 'Custom UX audit, SEO campaign & speed SLA',
      choices: ['Mobile-responsive basics', 'On-page SEO + speed optimisation', 'Other: tell us'],
    },
  },
];

const DECISION_SPECS: Readonly<Record<DecisionId, OptionSpec>> = {
  deliverable: {
    reason: 'Exact deliverable format is not settled.',
    builderRead: 'Static informational site',
    clientRead: 'Interactive web app with admin panel',
    choices: ['Static website', 'Website with CMS/admin', 'Web or mobile app'],
  },
  features: {
    reason: 'Feature behaviour can be built in several ways.',
    builderRead: 'Basic enquiry form or WhatsApp link',
    clientRead: 'Full interactive workflow with accounts',
    choices: ['WhatsApp enquiry only', 'Online form (pay later)', 'Full interactive feature'],
  },
  pages: {
    reason: 'Exact page count and list are not settled.',
    builderRead: '1–3 core pages',
    clientRead: '5+ separate pages',
    choices: ['1 page', '3–5 pages', '5+ pages'],
  },
  content: {
    reason: 'Unclear who writes the text and supplies photos.',
    builderRead: 'Client sends all final text & photos',
    clientRead: 'Builder writes copy and sources images',
    choices: [
      'Client provides all text & photos',
      'Builder writes copy',
      'Shared (client sends notes)',
    ],
  },
  deadline: {
    reason: 'No exact calendar date confirmed.',
    builderRead: '2–3 weeks after content is ready',
    clientRead: 'Live within a few days',
    choices: ['In 1 week (fewer pages)', 'In 2–3 weeks', 'By a specific date you give'],
  },
  budget: {
    reason: 'No concrete price cap in numbers.',
    builderRead: '₹25k–50k full build',
    clientRead: 'Under ₹10k starter site',
    choices: ['Under ₹10k', '₹10–25k', '₹25–50k'],
  },
  hosting: {
    reason: 'Domain and hosting ownership is not settled.',
    builderRead: 'Client buys & owns domain/hosting',
    clientRead: 'Included in project price',
    choices: [
      'Client already has domain & hosting',
      'Builder sets up (client pays)',
      'Free static hosting',
    ],
  },
  style: {
    reason: 'Subjective style word with no visual reference.',
    builderRead: 'Clean minimal template',
    clientRead: 'Custom illustrated brand design',
    choices: [
      'Minimal and clean',
      'Bold and colourful',
      'Classic and elegant (send 2 sites you like)',
    ],
  },
  revisions: {
    reason: 'No cap on rounds of changes.',
    builderRead: '2 rounds of tweaks included',
    clientRead: 'Unlimited changes until happy',
    choices: ['1 round of revisions', '2 rounds of revisions', '3 rounds of revisions'],
  },
  done: {
    reason: 'Sign-off criteria are not stated.',
    builderRead: 'Live on URL and working on mobile',
    clientRead: 'Ongoing tweaks after launch',
    choices: ['Live on domain + mobile check', 'Client written approval', 'Checklist sign-off'],
  },
};

/** Returns concrete option choices for an Unclear item, or null for other labels. */
export function optionsForItem(item: ReviewItem): OptionSpec | null {
  if (item.label !== 'unclear' || item.superseded) return null;
  if (item.reason === HEDGE_REASON) {
    return {
      reason: 'Tentative wish — unclear if it belongs in version 1.',
      builderRead: 'Later phase (out of v1 price)',
      clientRead: 'Included in version 1',
      choices: ['Include in version 1', LATER_PHASE],
    };
  }
  const haystack = `${item.value} ${item.quote ?? ''}`;
  for (const rule of KEYWORD_SPECS) {
    if (rule.pattern.test(haystack)) return rule.spec;
  }
  return DECISION_SPECS[item.decision];
}
