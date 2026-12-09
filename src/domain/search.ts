/**
 * Typo-tolerant, accent-insensitive search over the exercise library.
 *
 * Every query token must match some token of the document: exact > prefix >
 * substring > fuzzy (Damerau–Levenshtein ≤ 1 for 4–7 chars, ≤ 2 for longer).
 * Documents index names in every available language plus aliases, muscle and
 * equipment names, so "biceps mancuerna" or "benchpres" both work.
 */

export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}

export function tokenize(s: string): string[] {
  const n = normalizeText(s);
  return n ? n.split(/\s+/).filter(Boolean) : [];
}

/** Optimal string alignment distance with an early exit above `max`. */
export function damerauLevenshtein(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let prev2: number[] = new Array(lb + 1).fill(0);
  let prev: number[] = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const cur: number[] = [i];
    let rowMin = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[lb];
}

export interface SearchDoc {
  id: string;
  /** Primary names weigh more than secondary terms (muscles, equipment). */
  primary: string[];
  secondary: string[];
}

interface IndexedDoc {
  id: string;
  primaryTokens: string[];
  secondaryTokens: string[];
  primaryJoined: string;
}

export interface SearchIndex {
  docs: IndexedDoc[];
}

export function buildSearchIndex(docs: SearchDoc[]): SearchIndex {
  return {
    docs: docs.map((d) => {
      const primaryTokens = [...new Set(d.primary.flatMap(tokenize))];
      return {
        id: d.id,
        primaryTokens,
        secondaryTokens: [...new Set(d.secondary.flatMap(tokenize))].filter((t) => !primaryTokens.includes(t)),
        primaryJoined: d.primary.map(normalizeText).join(' | '),
      };
    }),
  };
}

function tokenScore(q: string, tokens: string[]): number {
  let best = 0;
  for (const t of tokens) {
    let s = 0;
    if (t === q) s = 10;
    else if (t.startsWith(q)) s = q.length >= 2 ? 7 : 3;
    else if (q.length >= 3 && t.includes(q)) s = 5;
    else if (q.length >= 4) {
      const max = q.length >= 8 ? 2 : 1;
      // Compare against the token and against its prefix of similar length,
      // so partially typed words with a typo still match.
      const d = Math.min(
        damerauLevenshtein(q, t, max),
        t.length > q.length ? damerauLevenshtein(q, t.slice(0, q.length), max) : max + 1,
      );
      if (d <= max) s = d === 1 ? 4 : 2.5;
    }
    if (s > best) best = s;
    if (best === 10) break;
  }
  return best;
}

export interface SearchHit {
  id: string;
  score: number;
}

export function search(index: SearchIndex, query: string, limit = 200): SearchHit[] {
  const q = tokenize(query);
  if (q.length === 0) return [];
  const nq = normalizeText(query);
  const hits: SearchHit[] = [];
  for (const d of index.docs) {
    let total = 0;
    let ok = true;
    for (const tok of q) {
      const p = tokenScore(tok, d.primaryTokens);
      const s = tokenScore(tok, d.secondaryTokens) * 0.6;
      const best = Math.max(p, s);
      if (best <= 0) {
        ok = false;
        break;
      }
      total += best;
    }
    if (!ok) continue;
    // Whole-phrase bonuses.
    if (d.primaryJoined.includes(nq)) total += 6;
    if (d.primaryJoined.startsWith(nq)) total += 4;
    hits.push({ id: d.id, score: total });
  }
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}
