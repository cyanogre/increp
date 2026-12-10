/**
 * Circuit ladders ("escaleras enganchadas").
 *
 * Exercises that share a `circuit` key are trained in rounds instead of one
 * after another: A₁ B₁ C₁ → A₂ B₂ C₂ → … Each exercise keeps its own ladder,
 * so with start 3 and +1 the first round is 3-3-3 and the next one 4-4-4.
 * The rest configured on each exercise is the rest after it inside a round
 * (short, e.g. 15 s), and the rest of the circuit's last exercise is the
 * rest between rounds (long, e.g. 120 s).
 */

export interface CircuitMember {
  circuit?: string | null;
}

/**
 * Canonical circuit keys for one day: members must be consecutive, a circuit
 * needs at least two exercises, and keys are renamed c1, c2… in order.
 */
export function normalizeCircuits<T extends CircuitMember>(items: T[]): T[] {
  const out = items.map((it) => ({ ...it, circuit: it.circuit || null }));
  let n = 0;
  for (let i = 0; i < out.length; ) {
    const key = out[i].circuit;
    let j = i + 1;
    while (key && j < out.length && out[j].circuit === key) j++;
    const size = j - i;
    const id = key && size >= 2 ? `c${++n}` : null;
    for (let k = i; k < j; k++) out[k] = { ...out[k], circuit: id };
    i = j;
  }
  return out;
}

/** Join item `i` with the next one (extending either side's circuit). */
export function linkWithNext<T extends CircuitMember>(items: T[], i: number): T[] {
  if (i < 0 || i >= items.length - 1) return items;
  const a = items[i].circuit;
  const b = items[i + 1].circuit;
  const key = a || b || `new-${i}`;
  const out = items.map((it) => (b && it.circuit === b) || (a && it.circuit === a) ? { ...it, circuit: key } : it);
  out[i] = { ...out[i], circuit: key };
  out[i + 1] = { ...out[i + 1], circuit: key };
  return normalizeCircuits(out);
}

/** Split the circuit between item `i` and the next one. */
export function unlinkFromNext<T extends CircuitMember>(items: T[], i: number): T[] {
  if (i < 0 || i >= items.length - 1 || !items[i].circuit || items[i].circuit !== items[i + 1].circuit) return items;
  const key = items[i].circuit;
  const out = items.map((it, k) => (k > i && it.circuit === key ? { ...it, circuit: `${key}-b` } : it));
  return normalizeCircuits(out);
}

export interface CircuitBlock {
  /** Circuit key, or null for a single exercise outside any circuit. */
  circuit: string | null;
  start: number;
  /** Indices into the list, in order. */
  indices: number[];
}

/** Groups a day's exercises into blocks: circuits and single exercises. */
export function circuitBlocks(items: CircuitMember[]): CircuitBlock[] {
  const blocks: CircuitBlock[] = [];
  items.forEach((it, i) => {
    const last = blocks[blocks.length - 1];
    if (it.circuit && last && last.circuit === it.circuit) last.indices.push(i);
    else blocks.push({ circuit: it.circuit || null, start: i, indices: [i] });
  });
  return blocks;
}
