import { describe, expect, it, jest } from '@jest/globals';

import { getE2eCoverImageUri, shouldSkipImagePicker } from './e2e-cover-image';

const mockCreate = jest.fn();
const mockWrite = jest.fn();
const COVER_URI = 'file:///cache/e2e-cover.png';

jest.mock('expo-file-system', () => ({
  Paths: { cache: '/cache' },
  File: class {
    exists = false;
    uri = COVER_URI;
    create = mockCreate;
    write = mockWrite;
  },
}));

describe('e2e cover image', () => {
  it('keeps the system picker unless the E2E flag is set at build time', () => {
    expect(shouldSkipImagePicker).toBe(false);
  });

  it('writes a generated image into the cache and returns its URI', () => {
    expect(getE2eCoverImageUri()).toBe(COVER_URI);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockWrite).toHaveBeenCalledTimes(1);
  });
});
