import { describe, expect, it } from 'vitest';
import { focusBonus, recommendTemplates, scoreTemplate, type Answers, type TemplateFacts } from '../recommend';

const tpl = (over: Partial<TemplateFacts>): TemplateFacts => ({ id: 'x', goal: 'general', level: 'beginner', daysPerWeek: 3, minutes: 40, compatible: true, ...over });
const answers = (over: Partial<Answers> = {}): Answers => ({ goal: null, experience: null, daysPerWeek: null, maxMinutes: null, ...over });

describe('template recommendation', () => {
  it('rules out incompatible equipment, harder levels and too many days', () => {
    expect(scoreTemplate(tpl({ compatible: false }), answers())).toBeNull();
    expect(scoreTemplate(tpl({ level: 'advanced' }), answers({ experience: 'beginner' }))).toBeNull();
    expect(scoreTemplate(tpl({ daysPerWeek: 4 }), answers({ daysPerWeek: 3 }))).toBeNull();
  });

  it('prefers the chosen goal, then exact level and days', () => {
    const list = [
      tpl({ id: 'general', goal: 'general' }),
      tpl({ id: 'hyp', goal: 'hypertrophy' }),
      tpl({ id: 'str', goal: 'strength' }),
    ];
    const out = recommendTemplates(list, answers({ goal: 'hypertrophy', experience: 'beginner', daysPerWeek: 3 }));
    expect(out.map((t) => t.id)).toEqual(['hyp', 'general', 'str']);
  });

  it('penalises sessions much longer than the time available', () => {
    const short = tpl({ id: 'short', minutes: 30 });
    const long = tpl({ id: 'long', minutes: 70 });
    const out = recommendTemplates([long, short], answers({ goal: 'general', maxMinutes: 45 }));
    expect(out.map((t) => t.id)).toEqual(['short']);
  });

  it('limits the list', () => {
    const many = Array.from({ length: 6 }, (_, i) => tpl({ id: `t${i}` }));
    expect(recommendTemplates(many, answers({ goal: 'general' }), 3)).toHaveLength(3);
  });

  it('favours templates that train the chosen focus areas more', () => {
    expect(focusBonus({ chest: 0.3 }, ['chest'])).toBe(2);
    expect(focusBonus({ chest: 0.16 }, ['chest'])).toBe(1);
    expect(focusBonus({ chest: 0.05 }, ['chest'])).toBe(0);
    expect(focusBonus({ chest: 0.3 }, [])).toBe(0);
    const legs = tpl({ id: 'legs', groupShare: { legs: 0.35, glutes: 0.2, chest: 0.05 } });
    const upper = tpl({ id: 'upper', groupShare: { chest: 0.3, back: 0.3, legs: 0.08 } });
    expect(recommendTemplates([upper, legs], answers({ goal: 'general', focus: ['legs', 'glutes'] })).map((t) => t.id)).toEqual(['legs', 'upper']);
    expect(recommendTemplates([legs, upper], answers({ goal: 'general', focus: ['chest'] })).map((t) => t.id)).toEqual(['upper', 'legs']);
  });
});

describe('focus areas', () => {
  it('keeps at most two, replacing the oldest', async () => {
    const { toggleFocus } = await import('@/domain/focus');
    expect(toggleFocus([], 'chest')).toEqual(['chest']);
    expect(toggleFocus(['chest', 'core'], 'legs')).toEqual(['core', 'legs']);
    expect(toggleFocus(['chest', 'core'], 'chest')).toEqual(['core']);
  });
});
