// ULID: 48-bit millisecond time + 80 random bits, Crockford base32, sortable by creation time.
// Monotonic within one millisecond (the random part is incremented), as the ULID spec describes.

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const TIME_CHARS = 10;
const RANDOM_CHARS = 16;
const ULID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{26}$/;

type RandomBytes = (length: number) => Uint8Array;

const defaultRandom: RandomBytes = (length) =>
  (
    globalThis as unknown as { crypto: { getRandomValues(array: Uint8Array): Uint8Array } }
  ).crypto.getRandomValues(new Uint8Array(length));

function encodeTime(ms: number): string {
  if (!Number.isInteger(ms) || ms < 0 || ms > 2 ** 48 - 1)
    throw new RangeError('ULID time out of range');
  let out = '';
  let rest = ms;
  for (let i = 0; i < TIME_CHARS; i += 1) {
    out = (ALPHABET[rest % 32] ?? '0') + out;
    rest = Math.floor(rest / 32);
  }
  return out;
}

/** Returns a generator; inject `now` and `random` in tests. */
export function createUlidFactory(
  now: () => number = Date.now,
  random: RandomBytes = defaultRandom,
): () => string {
  let lastTime = -1;
  let lastRandom: number[] = [];
  return () => {
    const time = now();
    if (time === lastTime) {
      // Increment the 80-bit random part as a base32 number.
      let i = RANDOM_CHARS - 1;
      while (i >= 0 && lastRandom[i] === 31) {
        lastRandom[i] = 0;
        i -= 1;
      }
      if (i < 0) throw new Error('ULID random part overflowed within one millisecond');
      lastRandom[i] = (lastRandom[i] ?? 0) + 1;
    } else {
      lastTime = time;
      lastRandom = Array.from(random(RANDOM_CHARS), (byte) => byte % 32);
    }
    return encodeTime(time) + lastRandom.map((digit) => ALPHABET[digit] ?? '0').join('');
  };
}

export const newUlid = createUlidFactory();

export function isUlid(value: string): boolean {
  return ULID_PATTERN.test(value);
}

export function decodeUlidTime(ulid: string): number {
  if (!isUlid(ulid)) throw new TypeError('not a ULID');
  let ms = 0;
  for (let i = 0; i < TIME_CHARS; i += 1) ms = ms * 32 + ALPHABET.indexOf(ulid.charAt(i));
  return ms;
}
