import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/lib/api-error';

const MAX_QUERY_RETRIES = 1;
const RETRY_DELAY_MS = 1_000;

/**
 * Only a failure that may be transient is worth a second attempt. A timeout already
 * waited the full request budget, so retrying it would double the spinner, and an
 * offline device or a 4xx answer will not change on its own.
 */
const RETRYABLE_CODES: ReadonlySet<string> = new Set(['NETWORK_UNAVAILABLE', 'SERVER_UNAVAILABLE', 'INTERNAL_ERROR']);

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false;
  return error instanceof ApiError && RETRYABLE_CODES.has(error.code);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        retryDelay: RETRY_DELAY_MS,
        // The default ('online') parks a query forever while NetInfo reports no
        // connection. Requests run network-first instead and fail fast with an
        // offline error the screen can show (splash-bootstrap-modo-offline ADR-002).
        networkMode: 'always',
      },
    },
  });
}
