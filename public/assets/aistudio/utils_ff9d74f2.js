(() => {
  // Bikram Sambat month lengths; 2084 onward may still be revised
  const BS = {
    2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
    2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
    2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
    2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30]
  };
  const MONTHS = ['बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कात्तिक', 'मंसिर', 'पुस', 'माघ', 'फागुन', 'चैत'];
  const START = Date.UTC(2025, 3, 14); // 1 Baisakh 2082
  const DAY = 86400000;
  const WORK_KEY = 'nvc-work';

  /** Convert ASCII digits in a number or string to Nepali Devanagari digits. */
  const np = n => String(n).replace(/\d/g, d => '०१२३४५६७८९'[d]);

  /** Return today's YYYY-MM-DD date string in Asia/Kathmandu timezone. */
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' }).format(new Date());

  /** Return UTC midnight timestamp (ms) for today's Kathmandu date. */
  const todayMs = () => Date.parse(today());

  /** Convert a UTC timestamp (ms) into a formatted Bikram Sambat date string. */
  function toBS(ms) {
    let n = Math.round((ms - START) / DAY);
    if (n < 0) return '—';
    for (const y in BS) {
      for (let m = 0; m < 12; m++) {
        if (n < BS[y][m]) return MONTHS[m] + ' ' + np(n + 1) + ', ' + np(y);
        n -= BS[y][m];
      }
    }
    return '—';
  }

  /** Read the aggregated work log from store. */
  function readWork() {
    try {
      return JSON.parse(window.store.getItem(WORK_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  /** Record a daily work entry into store. */
  function recordWork(task, count, hours, minutes) {
    const work = readWork();
    const day = today();
    work[day] = work[day] || {};
    work[day][task] = {
      count: Number(count) || 0,
      minutes: (Number(hours) || 0) * 60 + (Number(minutes) || 0)
    };
    try {
      window.store.setItem(WORK_KEY, JSON.stringify(work));
    } catch (e) {}
  }

  window.toBS = toBS;
  window.NVC = {
    DAY,
    np,
    today,
    todayMs,
    toBS,
    readWork,
    recordWork
  };
})();
