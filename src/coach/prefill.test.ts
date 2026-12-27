import { describe, expect, it } from 'vitest';
import { prefillWarmup, prefillWork } from './prefill';

const target = { sets: 4, repMin: 4, repMax: 6, restSec: 180 };
const s = (weight: number, reps: number, kind: 'work' | 'warmup' = 'work') => ({ weight, reps, kind, doneAt: 1 });

describe('prefillWork', () => {
  it('uses the starting weight and bottom of the range in the first session', () => {
    expect(prefillWork(0, [], [], { ...target, startWeight: 67.5 }, 'barbell')).toEqual({ weight: 67.5, reps: 4 });
  });
  it('leaves weight empty with no history, but bodyweight starts at 0 added', () => {
    expect(prefillWork(0, [], [], target, 'cable').weight).toBeNull();
    expect(prefillWork(0, [], [], target, 'bodyweight').weight).toBe(0);
  });
  it('repeats last time set by set', () => {
    const last = [s(70, 6), s(70, 5), s(65, 6)];
    expect(prefillWork(1, [s(70, 6)], last, target, 'barbell')).toEqual({ weight: 70, reps: 5 });
    expect(prefillWork(2, [s(70, 6), s(70, 5)], last, target, 'barbell')).toEqual({ weight: 65, reps: 6 });
    expect(prefillWork(3, [s(70, 6), s(70, 5), s(65, 6)], last, target, 'barbell')).toEqual({ weight: 65, reps: 6 });
  });
  it('follows a weight I changed today', () => {
    expect(prefillWork(1, [s(72.5, 4)], [s(70, 6), s(70, 5)], target, 'barbell')).toEqual({ weight: 72.5, reps: 5 });
  });
  it('ignores warm-ups', () => {
    expect(prefillWork(0, [s(40, 8, 'warmup')], [s(40, 8, 'warmup'), s(70, 6)], target, 'barbell').weight).toBe(70);
  });
});

describe('prefillWarmup', () => {
  it('ramps in loadable steps and never goes under the bar', () => {
    expect(prefillWarmup(0, 67.5, 'barbell', 2.5)).toEqual({ weight: 35, reps: 8 });
    expect(prefillWarmup(0, 30, 'barbell', 2.5).weight).toBe(20);
    expect(prefillWarmup(0, null, 'machine', 5).weight).toBeNull();
  });
});
