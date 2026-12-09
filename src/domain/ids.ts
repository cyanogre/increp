/** Id generation. The app injects expo-crypto's randomUUID at startup. */
let generator: () => string = () => {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  // RFC 4122 v4 fallback (non-cryptographic, only used if nothing better exists).
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
};

export function setIdGenerator(fn: () => string): void {
  generator = fn;
}

export function newId(): string {
  return generator();
}
