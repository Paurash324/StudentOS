/**
 * Centralized API client for StudentOS backend requests.
 *
 * Handles base URL resolution, cold-start-friendly timeouts, bounded retries
 * for transient Render / upstream errors, and user-safe error mapping.
 */

export type ApiErrorKind =
  | 'rate_limited'
  | 'unavailable'
  | 'not_configured'
  | 'too_large'
  | 'invalid'
  | 'timeout'
  | 'network'
  | 'unknown';

export class ApiError extends Error {
  kind: ApiErrorKind;
  status?: number;
  retryAfterSeconds?: number;

  constructor(
    message: string,
    kind: ApiErrorKind,
    status?: number,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function getApiBaseUrl(): string {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;
  if (apiBaseUrl) {
    return apiBaseUrl.replace(/\/+$/, '');
  }
  return '';
}

export function buildApiUrl(endpoint: string): string {
  const base = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return base ? `${base}${cleanEndpoint}` : cleanEndpoint;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

async function readDetailString(response: Response): Promise<string | undefined> {
  try {
    const data = await response.clone().json();
    if (typeof data?.detail === 'string' && data.detail.trim()) {
      return data.detail.trim();
    }
  } catch {
    // Non-JSON error body
  }
  return undefined;
}

const COLD_START_MESSAGE =
  'The server is taking a while to respond. It may be waking up; please try again in a moment.';

export interface ApiFetchOptions {
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
  opts: ApiFetchOptions = {}
): Promise<Response> {
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  const timeoutMs = opts.timeoutMs ?? (isFormData ? 90000 : 60000);
  const maxRetries = opts.retries ?? 1;
  const retryDelayMs = opts.retryDelayMs ?? 3000;
  const url = buildApiUrl(path);

  let attempt = 0;

  while (true) {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      if (response.ok) {
        return response;
      }

      const detail = await readDetailString(response);

      // 429 Rate Limited — never retry
      if (response.status === 429) {
        const retryAfterSeconds = parseRetryAfter(response.headers.get('Retry-After'));
        const msg = retryAfterSeconds
          ? `You're sending requests too quickly. Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} and try again.`
          : "You're sending requests too quickly. Please wait a minute and try again.";
        throw new ApiError(msg, 'rate_limited', 429, retryAfterSeconds);
      }

      // 503 Not Configured — never retry
      if (response.status === 503 && detail === 'AI service is not configured.') {
        throw new ApiError(
          'AI service is not configured.',
          'not_configured',
          503
        );
      }

      // Transient 502 / 503 / 504 — retry once
      if (
        (response.status === 502 || response.status === 503 || response.status === 504) &&
        attempt < maxRetries
      ) {
        attempt += 1;
        await sleep(retryDelayMs);
        continue;
      }

      if (response.status === 502 || response.status === 503 || response.status === 504) {
        throw new ApiError(COLD_START_MESSAGE, 'unavailable', response.status);
      }

      // Intentional user-facing 400 / 413 / 422 messages pass through
      if (response.status === 413) {
        throw new ApiError(
          detail || 'The file or request is too large.',
          'too_large',
          413
        );
      }
      if (response.status === 400 || response.status === 422) {
        throw new ApiError(
          detail || 'The request could not be processed. Please check your input and try again.',
          'invalid',
          response.status
        );
      }

      throw new ApiError(
        'Something went wrong. Please try again.',
        'unknown',
        response.status
      );
    } catch (err) {
      if (err instanceof ApiError) {
        throw err;
      }
      // Timeouts (AbortError) do not retry
      if (
        err &&
        typeof err === 'object' &&
        'name' in err &&
        (err as { name: string }).name === 'AbortError'
      ) {
        throw new ApiError(COLD_START_MESSAGE, 'timeout');
      }

      // Network failure (fetch TypeError) — retry once
      if (attempt < maxRetries) {
        attempt += 1;
        await sleep(retryDelayMs);
        continue;
      }

      throw new ApiError(COLD_START_MESSAGE, 'network');
    } finally {
      globalThis.clearTimeout(timer);
    }
  }
}

let warmedUp = false;

export function warmUpBackend(): void {
  if (warmedUp) return;
  warmedUp = true;
  try {
    void fetch(buildApiUrl('/api/health'), { method: 'GET' }).catch(() => {
      // Swallow all errors; warm-up is best-effort only.
    });
  } catch {
    // Swallow synchronous fetch errors in restricted environments.
  }
}

export function _resetWarmUpForTests(): void {
  warmedUp = false;
}
