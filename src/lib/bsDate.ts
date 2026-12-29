// Bikram Sambat month lengths; 2084 onward may be officially revised
const BS_MONTHS_BY_YEAR: Record<number, number[]> = {
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2086: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
};

const BS_MONTH_NAMES = [
  'बैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
];

const WEEKDAYS_NE = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'];

const START_MS = Date.UTC(2025, 3, 14); // 1 Baisakh 2082
export const DAY_MS = 86_400_000;

/** Convert ASCII digits to Nepali Devanagari digits. */
export function np(value: number | string): string {
  return String(value).replace(/\d/g, (d) => '०१२३४५६७८९'[Number(d)]);
}

/** Return today's YYYY-MM-DD date string in Asia/Kathmandu timezone. */
export function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' }).format(new Date());
}

/** Return UTC midnight timestamp (ms) for today's Kathmandu date. */
export function todayMs(): number {
  return Date.parse(todayISO());
}

/** Format duration in minutes into Nepali hours and minutes. */
export function formatDurationNe(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(m / 60);
  const mins = m % 60;
  return (hrs > 0 ? `${np(hrs)} घ. ` : '') + `${np(mins)} मि.`;
}

/** Convert UTC timestamp (ms) into formatted Bikram Sambat date string. */
export function toBS(ms: number): string {
  let diff = Math.round((ms - START_MS) / DAY_MS);
  if (diff < 0) return '—';
  for (const yearStr of Object.keys(BS_MONTHS_BY_YEAR)) {
    const year = Number(yearStr);
    const months = BS_MONTHS_BY_YEAR[year];
    for (let m = 0; m < 12; m++) {
      if (diff < months[m]) {
        return `${BS_MONTH_NAMES[m]} ${np(diff + 1)}, ${np(year)}`;
      }
      diff -= months[m];
    }
  }
  return '—';
}

export function bsMonthKey(ms: number): string {
  return toBS(ms).replace(/ [^ ,]+,/, ',');
}

export function weekdayShort(ms: number): string {
  return WEEKDAYS_NE[new Date(ms).getUTCDay()];
}

export function isoFromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}
