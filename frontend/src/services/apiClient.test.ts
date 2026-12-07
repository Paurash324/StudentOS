import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch, _resetWarmUpForTests, warmUpBackend } from './apiClient';

describe('apiClient', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    _resetWarmUpForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('maps 429 with numeric Retry-After to rate_limited with retryAfterSeconds', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Too many requests.' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'Retry-After': '17' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/api/chat', { method: 'POST' })).rejects.toMatchObject({
      name: 'ApiError',
      kind: 'rate_limited',
      status: 429,
      retryAfterSeconds: 17,
      message: "You're sending requests too quickly. Please wait 17 seconds and try again.",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses graceful fallback wording when Retry-After is missing or non-numeric', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Too many requests.' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'Retry-After': 'invalid-date' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/api/chat', { method: 'POST' })).rejects.toMatchObject({
      kind: 'rate_limited',
      status: 429,
      retryAfterSeconds: undefined,
      message: "You're sending requests too quickly. Please wait a minute and try again.",
    });
  });

  it('passes through string detail for 422 responses without retrying', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'No selectable text could be extracted from this PDF.' }), {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/api/parse-syllabus', { method: 'POST' })).rejects.toMatchObject({
      kind: 'invalid',
      status: 422,
      message: 'No selectable text could be extracted from this PDF.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries once after ~3s on 502 and succeeds on 200', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ reply: 'ok' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const promise = apiFetch('/api/chat', { method: 'POST' });
    await vi.advanceTimersByTimeAsync(3000);
    const res = await promise;

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does NOT retry 503 when AI service is not configured', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'AI service is not configured.' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/api/chat', { method: 'POST' })).rejects.toMatchObject({
      kind: 'not_configured',
      status: 503,
      message: 'AI service is not configured.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries once on network failure and succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const promise = apiFetch('/api/chat', { method: 'POST' });
    await vi.advanceTimersByTimeAsync(3000);
    const res = await promise;

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('aborts on timeout and does not retry', async () => {
    const fetchMock = vi.fn((_url, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const promise = apiFetch('/api/chat', { method: 'POST' }, { timeoutMs: 5000 });
    const expectation = expect(promise).rejects.toBeInstanceOf(ApiError);
    await vi.advanceTimersByTimeAsync(5000);
    await expectation;
    await expect(promise).rejects.toMatchObject({ kind: 'timeout' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('warmUpBackend never throws and fires once per page load', () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetchMock);

    expect(() => warmUpBackend()).not.toThrow();
    expect(() => warmUpBackend()).not.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
