/** A whole number from 0 up to, not including, `below`. */
export type RandomInt = (below: number) => number;

declare const crypto: { getRandomValues(array: Uint32Array): Uint32Array };

/** Cryptographic and unbiased. Works in browsers, Node and edge runtimes. */
export const secureRandomInt: RandomInt = (below) => {
  if (!Number.isInteger(below) || below < 1 || below > 2 ** 32) throw new RangeError(`Bad range: ${below}`);
  const limit = 2 ** 32 - (2 ** 32 % below);
  const box = new Uint32Array(1);
  let n: number;
  do n = crypto.getRandomValues(box)[0]!; while (n >= limit);
  return n % below;
};

/** A shuffled copy. Pass your own `randomInt` for repeatable tests. */
export function shuffle<T>(items: readonly T[], randomInt: RandomInt = secureRandomInt): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
