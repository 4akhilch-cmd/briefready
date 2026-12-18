/**
 * @module tests/unit/extras.test
 * Unit tests for Phase 3 extras: PII masking/unmasking, Markdown & WhatsApp
 * exports, live typing hints, and api-client retry + PII masking.
 */
import { describe, expect, it, vi } from 'vitest';
import { buildBrief } from '../../src/core/brief';
import { formatBriefMarkdown, formatWhatsApp } from '../../src/core/export';
import { liveHints } from '../../src/core/hints';
import { buildQuestions } from '../../src/core/questions';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import { ApiError, requestReview } from '../../src/lib/api-client';
import { maskPii, unmaskProposals, unmaskText } from '../../src/lib/pii';

describe('Phase 3: PII masking', () => {
  it('masks phone, email, UPI, Aadhaar, and PAN and restores them locally', () => {
    const raw =
      'Call +91 9876543210 or email raj@shop.in, UPI raj@okicici, Aadhaar 1234 5678 9012, PAN ABCDE1234F.';
    const { masked, map } = maskPii(raw);
    expect(masked).not.toContain('9876543210');
    expect(masked).not.toContain('raj@shop.in');
    expect(masked).not.toContain('raj@okicici');
    expect(masked).not.toContain('1234 5678 9012');
    expect(masked).not.toContain('ABCDE1234F');
    expect(unmaskText(masked, map)).toBe(raw);

    const restored = unmaskProposals(
      [
        {
          decision: 'content',
          label: 'confirmed',
          value: 'Email [EMAIL_1]',
          quote: 'email [EMAIL_1]',
        },
      ],
      map,
    );
    expect(restored[0]?.quote).toBe('email raj@shop.in');
    expect(unmaskText('plain text', new Map())).toBe('plain text');
    expect(unmaskProposals([], new Map())).toEqual([]);
  });

  it('api-client masks PII before sending, retries once on 500, and does not retry 400', async () => {
    let calls = 0;
    const retryFetch = vi.fn((_url: string, init?: RequestInit) => {
      calls += 1;
      const bodyText = typeof init?.body === 'string' ? init.body : '';
      expect(bodyText).not.toContain('9876543210');
      if (calls === 1) return Promise.resolve(new Response('err', { status: 503 }));
      return Promise.resolve(
        new Response(
          JSON.stringify({
            source: 'ai',
            proposals: [
              {
                decision: 'content',
                label: 'confirmed',
                value: 'Call [PHONE_1]',
                quote: '[PHONE_1]',
              },
            ],
          }),
          { status: 200 },
        ),
      );
    });
    const res = await requestReview('Call 9876543210 for website', retryFetch, 2000);
    expect(calls).toBe(2);
    expect(res.proposals[0]?.quote).toBe('9876543210');

    const badFetch = vi.fn(() => Promise.resolve(new Response('bad', { status: 400 })));
    await expect(requestReview('short', badFetch, 2000)).rejects.toBeInstanceOf(ApiError);
    expect(badFetch).toHaveBeenCalledTimes(1);

    const slowFetch = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_res, rej) => {
          init?.signal?.addEventListener('abort', () => {
            rej(new Error('aborted'));
          });
        }),
    );
    await expect(requestReview('Need website', slowFetch, 10)).rejects.toThrow('aborted');
    expect(slowFetch).toHaveBeenCalledTimes(2);
  });
});

describe('Phase 3: exports and live hints', () => {
  it('formats Markdown and WhatsApp exports with Confirmed, Not included, and questions', () => {
    const req = 'Need a modern website for my bakery, budget ₹20k. No login. Maybe a blog later.';
    const review = {
      ...buildReview({ request: req, proposals: rulesProposals(req), mode: 'rules' }),
      excludedOptions: ['Cart + online payment'],
    };
    const brief = buildBrief(review);
    const qs = buildQuestions(review.items);
    const md = formatBriefMarkdown(brief);
    expect(md).toContain('# Draft Project Brief (BriefReady)');
    expect(md).toContain('## Not included');
    expect(md).toContain('Cart + online payment');
    expect(md).toContain('## Maybe later');

    const wa = formatWhatsApp(brief, qs);
    expect(wa).toContain('*Project Brief*');
    expect(wa).toContain('*Confirmed:*');
    expect(wa).toContain('*Not included:*');
    expect(wa).toContain('*Quick questions before I start:*');

    const emptyBrief = buildBrief({
      request: 'Hi there',
      projectType: 'general',
      items: [],
    });
    expect(formatWhatsApp(emptyBrief, [])).toContain('*Project Brief*');
    expect(formatBriefMarkdown(emptyBrief)).toContain('# Draft Project Brief');
  });

  it('computes live typing hints without an API call', () => {
    expect(liveHints('hi')).toBe('');
    expect(liveHints('Need a modern website for my bakery, budget ₹20k.')).toContain(
      '1 vague word',
    );
    expect(liveHints('Need a modern website for my bakery, budget ₹20k.')).toContain(
      'budget found',
    );
    expect(liveHints('Need a modern sleek website quickly.')).toContain('no budget yet');
  });
});
