// A small seeded random number generator (mulberry32): the same seed gives
// the same mission, which is what makes the screenshot scenes and the
// headless tests repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffle a copy of `list` in place with the seeded random, Fisher-Yates. */
export function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

/** Pick one item from `list` with the seeded random. */
export function pick(list, random) {
  return list[Math.floor(random() * list.length)];
}

/** An integer in [min, max] with the seeded random. */
export function rollInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}
