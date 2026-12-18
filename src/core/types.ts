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

/** Where a review item came from. */
export type ItemSource = 'request' | 'reply' | 'user';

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
  /** True when replaced by a later statement in the same request. */
  readonly superseded?: boolean;
  /** True when the amount is approximate ("around 20k"). */
  readonly approximate?: boolean;
  /** Where this item came from (request, client reply, or user note). */
  readonly source?: ItemSource;
  /** Zero-based index into `ReviewResult.replies` when `source === 'reply'`. */
  readonly replyIndex?: number;
}

/** An in-request or reply contradiction flagged by code. */
export interface Conflict {
  readonly id: string;
  readonly kind:
    'style-budget' | 'page-count' | 'scope-complexity' | 'budget-scope' | 'deadline' | 'reply';
  readonly decision: DecisionId;
  readonly message: string;
  readonly quotes: readonly [string, string];
  readonly spans?: readonly [Span, Span];
  readonly question: string;
  /** Present for reply conflicts so the user can pick Keep original / Use reply. */
  readonly originalItemId?: string;
  readonly replyValue?: string;
  readonly replyQuote?: string;
  readonly replySpan?: Span;
  readonly resolved?: boolean;
}

/** A line excluded from client analysis (e.g. the freelancer's own chat messages). */
export interface IgnoredLine {
  readonly sender: string;
  readonly text: string;
  readonly span: Span;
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
  /** Optional item id this question relates to (for option chips). */
  readonly itemId?: string;
  /** Optional conflict id when generated from a conflict. */
  readonly conflictId?: string;
}

/** One client reply pasted in a follow-up turn. */
export interface ClientReply {
  readonly text: string;
  readonly version: number;
  readonly changes: readonly string[];
  readonly unmatched: readonly string[];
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
  /** In-request or reply contradictions found by code. */
  readonly conflicts?: readonly Conflict[];
  /** Non-client lines (e.g. "Me:" in a WhatsApp export) excluded from analysis. */
  readonly ignoredLines?: readonly IgnoredLine[];
  /** Client replies applied in follow-up rounds (v2, v3…). */
  readonly replies?: readonly ClientReply[];
  /** Revision number, starting at 1. */
  readonly version?: number;
  /** Selected option chips per item id (Improvement 1). */
  readonly selectedOptions?: Readonly<Record<string, readonly string[]>>;
  /** Options explicitly moved to "Not included" by the user. */
  readonly excludedOptions?: readonly string[];
}
