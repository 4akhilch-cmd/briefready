/**
 * @module core/types
 * Shared domain types for the brief review. Code decides every final label;
 * the model only proposes {@link Proposal} items.
 */

/** One decision a project brief must settle. */
export type DecisionId =
  | 'deliverable'
  | 'features'
  | 'pages'
  | 'content'
  | 'deadline'
  | 'budget'
  | 'hosting'
  | 'style'
  | 'revisions'
  | 'done';

/** Final label of a review item. `excluded` is a confirmed "we do NOT want X". */
export type Label = 'confirmed' | 'unclear' | 'missing' | 'excluded';

/** Which checklist applies to the request. */
export type ProjectType = 'web' | 'general';

/** Where the proposals came from. */
export type ReviewMode = 'ai' | 'rules';

/** An item proposed by the model (or by keyword rules) before verification. */
export interface Proposal {
  readonly decision: DecisionId;
  readonly label: 'confirmed' | 'unclear';
  readonly value: string;
  readonly quote: string;
}

/** Character span in the original request, end exclusive. */
export interface Span {
  readonly start: number;
  readonly end: number;
}

/** A verified review item shown to the user. */
export interface ReviewItem {
  readonly id: string;
  readonly decision: DecisionId;
  readonly label: Label;
  readonly value: string;
  /** Exact client words backing the item; absent for Missing items. */
  readonly quote?: string;
  readonly span?: Span;
  /** Why code changed or created the label (shown to the user). */
  readonly reason?: string;
  /** Present when the user overrode the label by hand. */
  readonly userNote?: string;
}

/** A proposal the code rejected or changed, listed in the assumptions log. */
export interface CaughtAssumption {
  readonly decision: DecisionId;
  readonly value: string;
  readonly quote: string;
  readonly kind: 'dropped' | 'downgraded';
  readonly reason: string;
  readonly span?: Span;
}

/** A question for the client about one open decision. */
export interface ClientQuestion {
  readonly decision: DecisionId;
  readonly text: string;
  readonly rank: number;
  readonly ticked: boolean;
}

/** Full result of reviewing one request. */
export interface ReviewResult {
  readonly request: string;
  readonly projectType: ProjectType;
  readonly mode: ReviewMode;
  readonly items: readonly ReviewItem[];
  readonly caught: readonly CaughtAssumption[];
  /** How many items the model proposed (AI mode), for the audit line. */
  readonly proposed?: number;
}
