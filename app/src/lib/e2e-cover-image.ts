import { File, Paths } from 'expo-file-system';

// Build-time switch for the local Maestro run: the system photo picker is outside the app and
// cannot be driven reliably, so E2E builds hand the form a generated image instead of opening it.
export const shouldSkipImagePicker = process.env.EXPO_PUBLIC_E2E_SKIP_IMAGE_PICKER === 'true';

const E2E_COVER_FILE_NAME = 'e2e-cover.png';
// 1x1 PNG. It is written to the cache directory because expo-file-system cannot read inside the
// app bundle, which is where a bundled asset would live; picker results are cache files too.
const E2E_COVER_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export function getE2eCoverImageUri(): string {
  const file = new File(Paths.cache, E2E_COVER_FILE_NAME);
  if (!file.exists) {
    file.create();
    file.write(Uint8Array.from(atob(E2E_COVER_PNG_BASE64), (char) => char.charCodeAt(0)));
  }
  return file.uri;
}
