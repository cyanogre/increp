import { describe, expect, it } from 'vitest';
import { recommendTemplates, scoreTemplate, type Answers, type TemplateFacts } from '../recommend';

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
});
