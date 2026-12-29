(() => {
  const { np } = window.NVC;

  const OFFICERS = 2; // प्रत्येक शाखामा अधिकृत संख्या
  const ORG = [
    ['प्रशासन तथा सूचना सङ्कलन महाशाखा', ['प्रशासन, योजना तथा अनुगमन शाखा', 'सूचना सङ्कलन तथा उजुरी व्यवस्थापन शाखा', 'आर्थिक प्रशासन शाखा', 'उजुरी छानविन तथा अन्वेषण शाखा', 'कानूनी राय तथा परामर्श शाखा', 'सम्पत्ति विवरण तथा आय अनुगमन शाखा', 'निर्णय कार्यान्वयन तथा अभिलेख व्यवस्थापन शाखा']],
    ['प्राविधिक परीक्षण तथा अनुगमन महाशाखा', ['प्राविधिक परीक्षण शाखा', 'प्राविधिक छानविन तथा अनुगमन शाखा', 'प्रयोगशाला परीक्षण शाखा', 'प्राविधिक परीक्षण तालिम तथा क्षमता विकास शाखा', 'सूचना प्रविधि शाखा']],
    ['प्रहरी महाशाखा', ['प्रहरी शाखा']]
  ];

  const users = { c: { name: 'केन्द्र प्रमुख', up: [] } };
  ORG.forEach(([div, branches], d) => {
    users['d' + d] = { name: 'महाशाखा प्रमुख, ' + div, up: ['c'] };
    branches.forEach((br, b) => {
      const bid = `b${d}-${b}`;
      users[bid] = { name: 'शाखा प्रमुख, ' + br, up: ['c', 'd' + d] };
      for (let o = 1; o <= OFFICERS; o++) {
        users[`o${d}-${b}-${o}`] = { name: `अधिकृत ${np(o)}, ${br}`, up: ['c', 'd' + d, bid], officer: true };
      }
    });
  });

  const under = id => Object.keys(users).filter(k => users[k].up.includes(id));
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  let session = {};
  try { session = JSON.parse(sessionStorage.getItem('nvc-session')) || {}; } catch (e) {}

  const me = users[session.id] ? session.id : null;
  const role = me && me[0];
  const [mode, target] = (session.view || (role === 'c' ? 'all:c' : 'self:' + me)).split(':');
  const key = (id, k) => `u|${id}|${k}`;
  const json = k => { try { return JSON.parse(get(k)); } catch (e) { return null; } };

  function read(k) {
    if (k === 'nvc-status-log') {
      const ids = users[target].officer ? [target] : under(target).filter(i => users[i].officer);
      return JSON.stringify(ids.flatMap(i => json(key(i, k)) || []));
    }
    if (k === 'nvc-work') {
      const sum = {};
      for (const i of mode === 'all' ? [target, ...under(target)] : [target]) {
        for (const [day, list] of Object.entries(json(key(i, k)) || {})) {
          for (const [task, v] of Object.entries(list)) {
            const t = ((sum[day] = sum[day] || {})[task] = sum[day][task] || { count: 0, minutes: 0 });
            t.count += v.count;
            t.minutes += v.minutes;
          }
        }
      }
      return JSON.stringify(sum);
    }
    return get(key(me, k));
  }

  window.store = {
    getItem: k => (me ? read(k) : null),
    setItem: (k, v) => { if (me) localStorage.setItem(key(me, k), v); }
  };

  function go(next) {
    try { sessionStorage.setItem('nvc-session', JSON.stringify(next)); } catch (e) {}
    location.reload();
  }

  const el = (tag, props) => Object.assign(document.createElement(tag), props);
  const app = document.querySelector('.app');

  if (!me) {
    app.hidden = true;
    document.body.classList.add('login-page');
    const box = el('div', {
      id: 'login',
      innerHTML: '<img class="login-logo" src="src/logo.jpeg" alt="राष्ट्रिय सतर्कता केन्द्र लोगो"><h1>राष्ट्रिय सतर्कता केन्द्र</h1><p>NVC Diary</p><label>पद<select id="lr"><option value="o">अधिकृत</option><option value="b">शाखा प्रमुख</option><option value="d">महाशाखा प्रमुख</option><option value="c">केन्द्र प्रमुख</option></select></label><label>महाशाखा<select id="ld"></select></label><label>शाखा<select id="lb"></select></label><label>अधिकृत<select id="lo"></select></label><button type="button">प्रवेश गर्नुहोस्</button>'
    });
    document.body.prepend(box);
    const q = id => box.querySelector('#' + id);
    const fill = (s, names) => s.replaceChildren(...names.map((n, i) => new Option(n, i)));
    fill(q('ld'), ORG.map(x => x[0]));
    fill(q('lo'), Array.from({ length: OFFICERS }, (_, i) => 'अधिकृत ' + np(i + 1)));
    const branches = () => fill(q('lb'), ORG[q('ld').value][1]);
    const show = () => [['ld', 'obd'], ['lb', 'ob'], ['lo', 'o']].forEach(([id, roles]) => {
      q(id).parentElement.hidden = !roles.includes(q('lr').value);
    });
    q('ld').onchange = branches;
    q('lr').onchange = show;
    branches();
    show();
    box.querySelector('button').onclick = () => {
      const r = q('lr').value, d = q('ld').value, b = q('lb').value;
      const id = r === 'c' ? 'c' : r === 'd' ? 'd' + d : r === 'b' ? `b${d}-${b}` : `o${d}-${b}-${+q('lo').value + 1}`;
      // पहिलेको डाटा पहिलो पटक प्रवेश गर्ने अधिकृतमा सार्ने
      if (r === 'o') {
        try {
          Object.keys(localStorage).filter(k => k.startsWith('nvc-')).forEach(k => {
            localStorage.setItem(key(id, k), localStorage.getItem(k));
            localStorage.removeItem(k);
          });
        } catch (e) {}
      }
      go({ id, tab: r === 'c' ? 'dashboard' : 'daily' });
    };
    return;
  }

  const who = el('div', { id: 'who' });
  const out = el('button', { type: 'button', textContent: 'बाहिर निस्कनुहोस्', onclick: () => go({}) });
  who.append(el('span', { textContent: users[me].name }), out);
  app.prepend(who);

  const tab = name => document.querySelector(`[aria-controls="${name}"]`);
  const box = el('label', { id: 'viewBox', textContent: 'कसको विवरण हेर्ने?' });
  const select = el('select', {});
  box.append(select);

  if (role !== 'o') {
    const add = (value, text) => select.add(new Option(text, value));
    if (role !== 'c') add('self:' + me, 'मेरो व्यक्तिगत');
    add('all:' + me, role === 'c' ? 'सम्पूर्ण केन्द्रको जम्मा' : role === 'd' ? 'महाशाखाको जम्मा' : 'शाखाको जम्मा');
    for (const id of under(me)) {
      if (!users[id].officer) add('all:' + id, 'जम्मा: ' + users[id].name.split(', ').slice(1).join(', '));
      add('self:' + id, users[id].name);
    }
    select.value = mode + ':' + target;
    document.querySelector('.tabs').after(box);
    select.onchange = () => go({ id: me, view: select.value, tab: session.tab });
    document.getElementById('complaints').classList.add('ro');
  }

  if (role === 'c') {
    tab('daily').hidden = true;
    document.querySelector('.tabs').style.gridTemplateColumns = '1fr 1fr';
  }

  const own = mode === 'self' && target === me;
  document.querySelectorAll('[role="tab"]').forEach(t => t.addEventListener('click', e => {
    const name = t.getAttribute('aria-controls');
    if (name === 'daily' && !own) {
      e.stopImmediatePropagation();
      go({ id: me, tab: 'daily' });
      return;
    }
    session.tab = name;
    box.hidden = name === 'daily';
    try { sessionStorage.setItem('nvc-session', JSON.stringify(session)); } catch (err) {}
  }));

  addEventListener('DOMContentLoaded', () => tab(session.tab || 'dashboard').click());
})();
