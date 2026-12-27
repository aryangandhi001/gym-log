import { describe, expect, it } from 'vitest';
import { addDays, dayOf, formatDay, mondayOf, programWeek, weekdayOf, weekLabel } from './dates';

const START = '2026-12-28';

describe('dates in Asia/Kolkata', () => {
  it('changes day at midnight IST, not midnight UTC', () => {
    expect(dayOf(Date.parse('2026-12-28T23:59:59+05:30'))).toBe('2026-12-28');
    expect(dayOf(Date.parse('2026-12-29T00:00:00+05:30'))).toBe('2026-12-29');
    expect(dayOf(Date.parse('2026-12-28T18:29:59Z'))).toBe('2026-12-28');
    expect(dayOf(Date.parse('2026-12-28T18:30:00Z'))).toBe('2026-12-29');
  });
  it('starts weeks on Monday', () => {
    expect(weekdayOf(START)).toBe(1);
    expect(weekdayOf('2027-01-03')).toBe(7);
    expect(mondayOf('2027-01-03')).toBe(START);
  });
  it('crosses the year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(formatDay('2027-01-01')).toBe('01 Jan');
  });
  it('counts program weeks', () => {
    expect(programWeek('2027-01-03', START)).toBe(1);
    expect(programWeek('2027-01-04', START)).toBe(2);
    expect(weekLabel('2026-12-27', START)).toBe('Starts Monday, 28 Dec');
    expect(weekLabel('2027-03-21', START)).toBe('Week 12 of 12');
    expect(weekLabel('2027-03-22', START)).toBe('12 weeks finished');
  });
});
