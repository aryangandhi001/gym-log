/** All calendar logic uses Asia/Kolkata (UTC+5:30, no daylight saving). Days are 'YYYY-MM-DD'. */
export type Day = string;
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7; // Monday = 1

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const PROGRAM_WEEKS = 12;

export function dayOf(ms: number): Day {
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);
}

const utc = (day: Day) => Date.parse(`${day}T00:00:00Z`);

export function addDays(day: Day, n: number): Day {
  return new Date(utc(day) + n * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: Day, to: Day): number {
  return Math.round((utc(to) - utc(from)) / DAY_MS);
}

export function weekdayOf(day: Day): Weekday {
  return (((new Date(utc(day)).getUTCDay() + 6) % 7) + 1) as Weekday;
}

export function weekdayName(w: Weekday): string {
  return WEEKDAYS[w - 1]!;
}

export function mondayOf(day: Day): Day {
  return addDays(day, 1 - weekdayOf(day));
}

/** '2026-12-28' -> '28 Dec' */
export function formatDay(day: Day): string {
  const [, m, d] = day.split('-');
  return `${d} ${MONTHS[Number(m) - 1]}`;
}

/** Program week by the calendar, so a missed week still counts. 0 or less = not started. */
export function programWeek(day: Day, start: Day): number {
  return Math.floor(daysBetween(start, day) / 7) + 1;
}

export function weekLabel(day: Day, start: Day): string {
  const week = programWeek(day, start);
  if (week < 1) return `Starts ${weekdayName(weekdayOf(start))}, ${formatDay(start)}`;
  if (week > PROGRAM_WEEKS) return `${PROGRAM_WEEKS} weeks finished`;
  return `Week ${week} of ${PROGRAM_WEEKS}`;
}

/** Minutes since midnight in India. */
export function minuteOfDay(ms: number): number {
  const d = new Date(ms + IST_OFFSET_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}
