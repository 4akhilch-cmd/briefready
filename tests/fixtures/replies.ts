/**
 * @module tests/fixtures/replies
 * The 5 two-turn reply test cases specified in the Round 3 brief (Improvement 2),
 * including 2 conflict cases (budget conflict and date conflict).
 */

/** One two-turn request + client reply fixture. */
export interface ReplyFixture {
  readonly id: string;
  readonly name: string;
  readonly request: string;
  readonly reply: string;
  readonly expectConflict: boolean;
}

export const REPLY_FIXTURES: readonly ReplyFixture[] = [
  {
    id: 'bakery-reply',
    name: 'Bakery request + reply settles pages, features, deadline',
    request:
      'Hi, I need a modern website for my bakery quickly. It should show our menu and let people order cakes. My budget is around ₹20k.',
    reply: '5 pages is fine, orders on WhatsApp only, launch on 20 January',
    expectConflict: false,
  },
  {
    id: 'portfolio-partial',
    name: 'Portfolio with 4 open items + reply answering 2 leaves other 2 open',
    request: 'I want a portfolio site ASAP, something sleek. Cheap please.',
    reply: '3 pages is enough. Budget ₹15k max.',
    expectConflict: false,
  },
  {
    id: 'budget-conflict',
    name: 'Budget conflict: around 20k vs 35,000',
    request: 'Need a 5 page website for my bakery. Budget around 20k.',
    reply: 'budget can go to 35,000',
    expectConflict: true,
  },
  {
    id: 'date-conflict',
    name: 'Date conflict: 20 Jan vs 5 Jan',
    request: 'Need a 4 page website for my clinic. Launch by 20 Jan.',
    reply: 'need it by 5 Jan',
    expectConflict: true,
  },
  {
    id: 'hinglish-reply',
    name: 'Hinglish reply: 5 pages Confirmed [Reply], payment baad mein stays Unclear',
    request: 'Bhai mujhe ek website chahiye apni coaching ke liye. Budget 15k hai.',
    reply: 'haan 5 pages chahiye, payment baad mein',
    expectConflict: false,
  },
];
