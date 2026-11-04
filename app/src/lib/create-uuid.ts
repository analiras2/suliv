const UUID_TEMPLATE = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx';
const HEX_RADIX = 16;
const VARIANT_MASK = 0x3;
const VARIANT_FLAG = 0x8;

/**
 * Generates an RFC 4122 version 4 UUID. Hermes has no global `crypto`, so this falls back to
 * Math.random, which is fine for the local ids and dedup keys it is used for.
 */
export function createUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return UUID_TEMPLATE.replace(/[xy]/g, (placeholder) => {
    // eslint-disable-next-line sonarjs/pseudo-random
    const randomNibble = Math.floor(Math.random() * HEX_RADIX);
    const nibble = placeholder === 'x' ? randomNibble : (randomNibble & VARIANT_MASK) | VARIANT_FLAG;
    return nibble.toString(HEX_RADIX);
  });
}
