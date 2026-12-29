(() => {
  const { DAY, np, toBS, today, readWork } = window.NVC;

  const $ = id => document.getElementById(id);
  const COLORS = ['#2f62d6', '#0fa36b', '#ee8100', '#6a4fc4', '#b8327f', '#14809a'];
  const time = m => (m >= 60 ? np(Math.floor(m / 60)) + ' घ. ' : '') + np(m % 60) + ' मि.';
  const buttons = document.querySelectorAll('#dPeriods button');

  let days = 0;
  let current = [];
  let open = null;

  const iso = ms => new Date(ms).toISOString().slice(0, 10);
  const monthKey = ms => toBS(ms).replace(/ [^ ,]+,/, ',');

  // पछिल्लो १२ महिना (वि.सं.), पुरानोदेखि नयाँ
  function months(now) {
    const keys = [];
    let start = now;
    for (let ms = now; ms > now - 400 * DAY; ms -= DAY) {
      const k = monthKey(ms);
      if (!keys.includes(k)) {
        if (keys.length === 12) break;
        keys.push(k);
      }
      start = ms;
    }
    return { keys: keys.reverse(), start };
  }

  function bar(text, value, max, i) {
    const row = document.createElement('div');
    const line = document.createElement('i');
    row.className = 'row';
    line.style.width = (value / max * 100) + '%';
    line.style.background = COLORS[i % COLORS.length];
    row.append(text, line);
    return row;
  }

  function showDetail() {
    if (!open) return;
    const isCount = open === 'count';
    const key = isCount ? 'count' : 'minutes';
    const list = current.filter(([, t]) => t[key]).sort((a, b) => b[1][key] - a[1][key]);
    const sum = list.reduce((n, [, t]) => n + t[key], 0);
    const max = Math.max(1, ...list.map(([, t]) => t[key]));
    const period = [...buttons].find(b => Number(b.dataset.days) === days).textContent;

    $('detailTitle').textContent = (isCount ? 'सम्पादित कार्य' : 'लागेको समय') + ' (' + period + ')';
    $('detailTotal').textContent = isCount ? 'जम्मा संख्या: ' + np(sum) : 'जम्मा समय: ' + time(sum);
    $('detailList').replaceChildren(...list.map(([name, t], i) =>
      bar(`${name}: ${isCount ? np(t.count) : time(t.minutes)} (${np(Math.round(t[key] / sum * 100))}%)`, t[key], max, i)));
    if (!list.length) $('detailList').textContent = 'यस अवधिमा कुनै कार्य सेभ गरिएको छैन।';
  }

  [['kCount', 'count'], ['kTime', 'time']].forEach(([id, type]) => {
    const card = $(id).parentElement;
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    const show = () => {
      open = type;
      render();
      $('detail').showModal();
    };
    card.addEventListener('click', show);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        show();
      }
    });
  });

  $('detail').addEventListener('click', e => {
    if (e.target === $('detail')) $('detail').close();
  });

  function render() {
    const now = Date.parse(today());
    const work = readWork();
    const year = days === 365 ? months(now) : null;
    const from = year ? year.start : now - Math.max(0, days - 1) * DAY;

    buttons.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.days) === days)));

    const tasks = {};
    for (const [day, list] of Object.entries(work)) {
      if (Date.parse(day) < from || Date.parse(day) > now) continue;
      for (const [name, v] of Object.entries(list)) {
        const t = (tasks[name] = tasks[name] || { count: 0, minutes: 0 });
        t.count += v.count;
        t.minutes += v.minutes;
      }
    }

    const rows = Object.entries(tasks)
      .filter(([, t]) => t.count || t.minutes)
      .sort((a, b) => b[1].minutes - a[1].minutes);

    $('kCount').textContent = np(rows.reduce((n, [, t]) => n + t.count, 0));
    $('kTime').textContent = time(rows.reduce((n, [, t]) => n + t.minutes, 0));

    let log = [];
    try { log = JSON.parse(window.store.getItem('nvc-status-log')) || []; } catch (e) {}
    const sum = (type, f) => log.reduce((n, e) => n + (e.type === type && e.day >= f ? e.n : 0), 0);
    $('kAdded').textContent = np(sum('added', from));
    $('kDone').textContent = np(sum('resolved', from));

    const total = sum('added', 0);
    const done = sum('resolved', 0);
    const pct = total ? Math.round(done / total * 100) : 0;
    $('donut').style.background = total ? `conic-gradient(#0fa36b ${pct}%, #ee8100 0)` : '#ddd';
    $('rate').textContent = np(pct) + '%';
    $('legend').textContent = `🔵 कुल: ${np(total)}\n🟠 चालु: ${np(total - done)}\n🟢 फर्छ्यौट: ${np(done)}`;

    current = rows;
    const totalOf = ms => Object.values(work[iso(ms)] || {}).reduce((n, v) => n + v.minutes, 0);

    let points;
    if (year) {
      const sums = Object.fromEntries(year.keys.map(k => [k, 0]));
      for (let ms = year.start; ms <= now; ms += DAY) sums[monthKey(ms)] += totalOf(ms);
      points = year.keys.map(k => ({ label: k.split(' ')[0].replace(',', '').slice(0, 3), name: k, m: sums[k] }));
    } else {
      const n = days === 30 ? 30 : 7;
      points = Array.from({ length: n }, (_, i) => {
        const ms = now - (n - 1 - i) * DAY;
        const date = toBS(ms);
        const label = n === 7
          ? ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'][new Date(ms).getUTCDay()]
          : ((n - 1 - i) % 5 === 0 ? date.split(' ')[1].replace(',', '') : '\u00a0');
        return { label, name: date, m: totalOf(ms) };
      });
    }

    $('trendTitle').textContent = year ? 'पछिल्लो १२ महिनाको कार्य समय' : `पछिल्लो ${days === 30 ? '३०' : '७'} दिनको कार्य समय`;
    $('trend').className = year ? 'year' : days === 30 ? 'month' : '';

    const top = Math.max(1, ...points.map(d => d.m));
    $('trend').replaceChildren(...points.map(d => {
      const col = document.createElement('div');
      const column = document.createElement('i');
      col.title = d.name + ': ' + time(d.m);
      column.style.height = (d.m / top * 90) + 'px';
      const value = d.m && days !== 30 ? np(+(d.m / 60).toFixed(1)) + (year ? '' : ' घ.') : '';
      col.append(value, column, d.label);
      return col;
    }));

    showDetail();

    const max = Math.max(1, ...rows.map(([, t]) => t.minutes));
    $('report2').replaceChildren(...rows.map(([name, t], i) => {
      const row = document.createElement('div');
      const barEl = document.createElement('i');
      row.className = 'row';
      barEl.style.width = (t.minutes / max * 100) + '%';
      barEl.style.background = COLORS[i % COLORS.length];
      row.append(`${name} — ${np(t.count)} कार्य, ${time(t.minutes)}`, barEl);
      return row;
    }));
    if (!rows.length) $('report2').textContent = 'यस अवधिमा कुनै कार्य सेभ गरिएको छैन।';
  }

  buttons.forEach(b => b.addEventListener('click', () => { days = Number(b.dataset.days); render(); }));
  document.querySelectorAll('[role="tab"]').forEach(t => t.addEventListener('click', render));
  render();
})();
