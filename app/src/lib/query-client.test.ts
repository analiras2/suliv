import { describe, expect, it } from '@jest/globals';

import { ApiError } from '@/lib/api-error';
import { shouldRetryQuery } from '@/lib/query-client';

describe('shouldRetryQuery', () => {
  it('retries a transient failure once', () => {
    expect(shouldRetryQuery(0, new ApiError('SERVER_UNAVAILABLE', 503))).toBe(true);
    expect(shouldRetryQuery(0, new ApiError('NETWORK_UNAVAILABLE', null))).toBe(true);
    expect(shouldRetryQuery(1, new ApiError('SERVER_UNAVAILABLE', 503))).toBe(false);
  });

  it('does not retry timeouts, offline or client errors', () => {
    expect(shouldRetryQuery(0, new ApiError('REQUEST_TIMEOUT', null))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError('NETWORK_OFFLINE', null))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError('NOT_FOUND', 404))).toBe(false);
    expect(shouldRetryQuery(0, new Error('boom'))).toBe(false);
  });
});
