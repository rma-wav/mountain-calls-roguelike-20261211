// A small seeded random number generator: the same seed gives the same mountain,
// which is what makes a run repeatable and the screenshot scenes deterministic.
// Written from the mulberry32 recurrence, implemented here in this file.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max), drawn from `random`. */
export function intBetween(random, min, max) {
  return min + Math.floor(random() * (max - min));
}

/** One element of `items`, drawn from `random`. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** A shuffled copy of `items`, drawn from `random` (Fisher-Yates). */
export function shuffled(random, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
