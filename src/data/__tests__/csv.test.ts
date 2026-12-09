import { describe, expect, it } from 'vitest';
import { csvCell } from '../backup';

describe('csvCell', () => {
  it('leaves plain values alone and empties nullish ones', () => {
    expect(csvCell('Sentadilla')).toBe('Sentadilla');
    expect(csvCell(42.5)).toBe('42.5');
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });

  it('quotes separators, quotes and line breaks', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
  });

  it('neutralises text that a spreadsheet would run as a formula', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-cmd')).toBe("'-cmd");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('keeps negative numbers as numbers', () => {
    expect(csvCell(-2.5)).toBe('-2.5');
  });
});
