import { describe, expect, it } from 'vitest';
import es from '../es';
import en from '../en';

function flatten(obj: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      flatten(v, prefix ? `${prefix}.${k}` : k, out);
    }
  } else {
    out[prefix] = String(obj);
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();

describe('i18n resources', () => {
  const fes = flatten(es);
  const fen = flatten(en);

  it('have exactly the same keys in es and en', () => {
    expect(Object.keys(fen).sort()).toEqual(Object.keys(fes).sort());
  });

  it('use the same interpolation placeholders in both languages', () => {
    for (const key of Object.keys(fes)) {
      expect(placeholders(fen[key] ?? ''), key).toEqual(placeholders(fes[key]));
    }
  });

  it('have no empty strings', () => {
    for (const [key, value] of Object.entries({ ...fes, ...fen })) {
      expect(value.trim().length, key).toBeGreaterThan(0);
    }
  });

  it('do not hardcode weight units next to load placeholders', () => {
    for (const [key, value] of Object.entries({ ...fes, ...fen })) {
      if (key.includes('progression.reasons')) {
        expect(value, key).not.toMatch(/{{(from|to)}} ?(kg|lb)/);
      }
    }
  });
});
