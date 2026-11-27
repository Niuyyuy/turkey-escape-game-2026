// A small seeded generator: the same seed deals the same run, which is what makes the
// screenshot scenes repeatable. Mulberry32 — a 32-bit state stirred by integer maths,
// returning a float in [0, 1) on every call.
export function createRandom(seed) {
  let state = seed | 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
