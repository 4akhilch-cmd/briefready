import { describe, expect, it, vi } from 'vitest';
import { createReviewHandler, type ReviewHandlerDeps } from '../../api/review';
import { createHealthHandler, type HealthResponse } from '../../api/health';
import type { GeminiClient } from '../../src/lib/gemini';
import type { ApiHandler, ApiResponse } from '../../src/lib/http';
import { SlidingWindowRateLimiter } from '../../src/lib/ratelimit';
import type { ReviewResponse } from '../../src/lib/schemas';

async function invoke(
  handler: ApiHandler,
  method: 'GET' | 'POST',
  body?: unknown,
): Promise<{ status: number; body: unknown }> {
  let raw = '';
  const res: ApiResponse = {
    statusCode: 200,
    setHeader: () => undefined,
    end(chunk) {
      raw = chunk ?? '';
    },
  };
  await handler({ method, headers: {}, body }, res);
  return { status: res.statusCode, body: JSON.parse(raw) as unknown };
}

function fakeClient(generateJson: GeminiClient['generateJson']): GeminiClient {
  return {
    model: 'm',
    embedModel: 'e',
    generateJson,
    generateGroundedSearch: vi.fn(),
    embedTexts: vi.fn(),
  };
}

function reviewWith(getClient: ReviewHandlerDeps['getClient']): ApiHandler {
  return createReviewHandler({ getClient, rateLimiter: new SlidingWindowRateLimiter() });
}

describe('api/health', () => {
  it('never exposes the key', async () => {
    const handler = createHealthHandler({ env: { GEMINI_API_KEY: 'secret-key' } });
    const res = await invoke(handler, 'GET');
    expect(res.status).toBe(200);
    expect((res.body as HealthResponse).aiConfigured).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('secret-key');
  });
});

const TEXT = 'Need a website for my gym by 5 March, budget ₹30k.';
const PROPOSAL = {
  decision: 'deliverable',
  label: 'confirmed',
  value: 'Gym website',
  quote: 'website for my gym',
};

describe('api/review', () => {
  it('returns cleaned AI proposals', async () => {
    const gen = vi
      .fn()
      .mockResolvedValue({ items: [{ ...PROPOSAL, value: '<b>Gym</b> website' }] });
    const res = await invoke(
      reviewWith(() => fakeClient(gen)),
      'POST',
      { text: TEXT },
    );
    expect(res.status).toBe(200);
    expect(res.body as ReviewResponse).toEqual({ source: 'ai', proposals: [PROPOSAL] });
  });

  it('falls back to keyword rules with no key, on errors and on empty output', async () => {
    const noKey = (
      await invoke(
        reviewWith(() => null),
        'POST',
        { text: TEXT },
      )
    ).body as ReviewResponse;
    expect(noKey.source).toBe('fallback');
    expect(noKey.proposals.map((p) => p.decision)).toEqual(['deliverable', 'budget', 'deadline']);
    const boom = fakeClient(vi.fn().mockRejectedValue(new Error('boom')));
    expect(
      (
        (
          await invoke(
            reviewWith(() => boom),
            'POST',
            { text: TEXT },
          )
        ).body as ReviewResponse
      ).source,
    ).toBe('fallback');
    const empty = fakeClient(
      vi.fn().mockResolvedValue({ items: [{ ...PROPOSAL, quote: '<i></i>' }] }),
    );
    expect(
      (
        (
          await invoke(
            reviewWith(() => empty),
            'POST',
            { text: TEXT },
          )
        ).body as ReviewResponse
      ).source,
    ).toBe('fallback');
  });

  it('rejects too-short or extra-field input with 400', async () => {
    expect(
      (
        await invoke(
          reviewWith(() => null),
          'POST',
          { text: 'hi' },
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await invoke(
          reviewWith(() => null),
          'POST',
          { text: TEXT, extra: 1 },
        )
      ).status,
    ).toBe(400);
  });
});

describe('api defaults and cache', () => {
  it('serves repeats from cache and works with default deps', async () => {
    const { TtlLruCache } = await import('../../src/lib/cache');
    const gen = vi.fn().mockResolvedValue({ items: [PROPOSAL] });
    const handler = createReviewHandler({
      getClient: () => fakeClient(gen),
      cache: new TtlLruCache<ReviewResponse>(),
      rateLimiter: new SlidingWindowRateLimiter(),
    });
    await invoke(handler, 'POST', { text: TEXT });
    await invoke(handler, 'POST', { text: TEXT });
    expect(gen).toHaveBeenCalledTimes(1);
    const prev = process.env['GEMINI_API_KEY'];
    delete process.env['GEMINI_API_KEY'];
    const res = await invoke(createReviewHandler(), 'POST', { text: TEXT });
    expect((res.body as ReviewResponse).source).toBe('fallback');
    if (prev !== undefined) process.env['GEMINI_API_KEY'] = prev;
  });

  it('health works with default deps', async () => {
    const res = await invoke(createHealthHandler(), 'GET');
    expect(res.status).toBe(200);
  });
});
