import { expect, test } from 'bun:test';
import { sampleContent } from '../../server/src/daily/example.test-data';
import { totalMinutes } from '../../server/src/daily/model';
import { redistribute, suggestedTimes } from './dailyTiming';

test('The preview and the initial manual allocation add up to the requested duration', () => {
  expect(suggestedTimes(60)).toEqual([10, 40, 10]);
  for (const duration of [3, 35, 70, 90, 1440]) {
    expect(suggestedTimes(duration).reduce((sum, n) => sum + n, 0)).toBe(duration);
  }
});

test('Changing duration preserves text, activity order and positive integer minutes', () => {
  for (const duration of [6, 7, 17, 35, 70, 90, 1440]) {
    const updated = redistribute(sampleContent, duration);
    expect(totalMinutes(updated)).toBe(duration);
    expect(updated.steps.map(s => s.title)).toEqual(sampleContent.steps.map(s => s.title));
    for (const part of [updated.opening, ...updated.steps, updated.closing]) {
      expect(Number.isInteger(part.minutes) && part.minutes >= 1).toBe(true);
    }
  }
  expect(totalMinutes(sampleContent)).toBe(60);
  expect(redistribute(sampleContent, 90).opening.minutes).toBe(15);
  expect(() => redistribute(sampleContent, 5)).toThrow();
});
