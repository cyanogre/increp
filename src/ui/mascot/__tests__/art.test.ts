import { describe, expect, it } from 'vitest';
import { poses, toSvg } from '../art';

describe('mascot art', () => {
  for (const [name, pose] of Object.entries(poses)) {
    it(`${name}: renders a clean SVG`, () => {
      const svg = toSvg(pose, { rim: '#FFFFFF', background: '#F6F0E4' });
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      expect(svg).toContain(`viewBox="0 0 ${pose.width} ${pose.height}"`);
    });

    it(`${name}: layer ids are unique and rim exclusions exist`, () => {
      const ids = pose.layers.map((l) => l.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of pose.noRim ?? []) expect(ids).toContain(id);
    });
  }

  it('hidden layers are left out of the still image', () => {
    const squint = poses.lift.layers.find((l) => l.id === 'eyesSquint');
    expect(squint?.hidden).toBe(true);
    const withSquint = toSvg({ ...poses.lift, layers: poses.lift.layers.map((l) => ({ ...l, hidden: false })) });
    expect(toSvg(poses.lift).length).toBeLessThan(withSquint.length);
  });

  it('the sticker edge is optional', () => {
    expect(toSvg(poses.rest, { rim: '#FFFFFF' }).length).toBeGreaterThan(toSvg(poses.rest).length);
  });
});
