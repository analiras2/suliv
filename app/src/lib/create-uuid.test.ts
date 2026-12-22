import { afterEach, describe, expect, it } from '@jest/globals';

import { createUuid } from './create-uuid';

const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('createUuid', () => {
  const originalCrypto = globalThis.crypto;

  afterEach(() => {
    Object.defineProperty(globalThis, 'crypto', { value: originalCrypto, configurable: true });
  });

  it('falls back to a valid v4 UUID when the runtime has no crypto', () => {
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });

    const ids = new Set(Array.from({ length: 50 }, () => createUuid()));

    expect(ids.size).toBe(50);
    ids.forEach((id) => expect(id).toMatch(UUID_V4_PATTERN));
  });
});
