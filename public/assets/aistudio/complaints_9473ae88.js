(() => {
  const { DAY, np, toBS, todayMs } = window.NVC;

  const $ = id => document.getElementById(id);
  const buttons = document.querySelectorAll('#complaints .periods button');
  const KEY = 'nvc-status-log';
  let log = [];
  try { log = JSON.parse(window.store.getItem(KEY)) || []; } catch (e) {}

  let current = buttons[0];
  const num = id => Math.max(0, Math.floor(Number($(id).value) || 0));
  const sum = (type, from) => log.reduce((t, e) => t + (e.type === type && e.day >= from ? e.n : 0), 0);

  function render() {
    const days = Number(current.dataset.days);
    const now = todayMs();
    const from = now - Math.max(0, days - 1) * DAY;
    const word = current.dataset.word;

    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === current)));
    $('bsDate').textContent = days ? toBS(from) + ' देखि ' + toBS(now) + ' सम्म' : toBS(now);
    $('addedLabel').textContent = word + ' थप उजुरी';
    $('resolvedLabel').textContent = word + ' फर्छ्यौट उजुरी';
    $('addedSum').textContent = word + ' जम्मा थप: ' + np(sum('added', from));
    $('resolvedSum').textContent = word + ' जम्मा फर्छ्यौट: ' + np(sum('resolved', from));

    const total = sum('added', 0);
    const done = sum('resolved', 0);
    $('total').textContent = np(total);
    $('active').textContent = np(total - done);
    $('done').textContent = np(done);
    $('remain').textContent = np(total - done);
    $('undo').hidden = !log.length;
  }

  function save() {
    try { window.store.setItem(KEY, JSON.stringify(log)); } catch (e) {}
    render();
  }

  function add(type) {
    const n = num(type);
    if (!n) {
      $('statusMsg').textContent = 'संख्या राख्नुहोस्।';
      return;
    }
    if (type === 'resolved' && n > sum('added', 0) - sum('resolved', 0)) {
      $('statusMsg').textContent = 'फर्छ्यौट संख्या बाँकी उजुरीभन्दा बढी हुन सक्दैन।';
      return;
    }
    log.push({ type, n, day: todayMs() });
    $(type).value = '';
    $('statusMsg').textContent = '';
    save();
  }

  buttons.forEach(b => b.addEventListener('click', () => { current = b; render(); }));
  ['added', 'resolved'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') add(id); }));
  document.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => add(b.dataset.add)));

  $('undo').addEventListener('click', () => {
    // removing an addition must not leave more resolved than added
    const last = log[log.length - 1];
    if (last.type === 'added' && sum('added', 0) - last.n < sum('resolved', 0)) return;
    log.pop();
    $('statusMsg').textContent = '';
    save();
  });

  document.querySelectorAll('.step button[data-for]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.for;
    $(id).value = Math.max(0, num(id) + Number(b.dataset.by));
  }));

  document.querySelectorAll('[role="tab"]').forEach(t => t.addEventListener('click', render));
  render();
})();
