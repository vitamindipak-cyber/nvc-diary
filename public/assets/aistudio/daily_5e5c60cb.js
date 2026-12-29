(() => {
  const { today, recordWork } = window.NVC;

  const tabs = document.querySelectorAll('[role="tab"]');
  const inquiry = document.getElementById('inquiry');
  const daily = document.getElementById('daily');
  const openBtn = document.getElementById('openInquiry');
  const back = document.getElementById('back');

  function showInquiry(on) {
    inquiry.hidden = !on;
    daily.hidden = on;
    window.scrollTo(0, 0);
    (on ? back : openBtn).focus({ preventScroll: true });
  }

  openBtn.addEventListener('click', () => showInquiry(true));
  back.addEventListener('click', () => showInquiry(false));

  tabs.forEach(tab => tab.addEventListener('click', () => {
    inquiry.hidden = true;
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  }));

  // Count-based entry modal (inquiry sub-tasks and correspondence)
  const entry = document.getElementById('entry');
  const form = document.getElementById('entryForm');
  const entryTitle = document.getElementById('entryTitle');
  const KEY = 'nvc-inquiry';
  let saved = {};
  try { saved = JSON.parse(window.store.getItem(KEY)) || {}; } catch (e) {}

  function openEntry(name, label) {
    document.getElementById('countLabel').textContent = label;
    form.reset();
    entryTitle.textContent = name;
    for (const [k, v] of Object.entries(saved[name] && saved[name].day === today() ? saved[name] : {})) {
      if (k !== 'day') form.elements[k].value = v;
    }
    entry.showModal();
  }

  inquiry.querySelectorAll('.card').forEach(card => card.addEventListener('click', () =>
    openEntry(card.querySelector('span').textContent, 'सम्पादित कार्य संख्या')));
  document.getElementById('openLetter').addEventListener('click', () => openEntry('पत्राचार', 'पत्राचार संख्या'));
  document.getElementById('cancel').addEventListener('click', () => entry.close());

  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(form));
    saved[entryTitle.textContent] = { ...v, day: today() };
    recordWork(entryTitle.textContent, v.count, v.hours, v.minutes);
    try { window.store.setItem(KEY, JSON.stringify(saved)); } catch (err) {}
    entry.close();
  });

  // Nepali speech-to-text support
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  let micStatus;
  let session = null;

  function stopListening() {
    if (!session) return;
    const { rec, mic } = session;
    session = null;
    rec.onresult = rec.onerror = rec.onend = null;
    rec.abort();
    mic.classList.remove('on');
    micStatus.textContent = '';
  }

  function listen(input, mic, status) {
    micStatus = status;
    if (!Speech) {
      micStatus.textContent = 'यो ब्राउजरमा भ्वाइस इनपुट चल्दैन। टाइप गर्नुहोस्।';
      return;
    }
    const again = session && session.mic === mic;
    stopListening();
    micStatus = status;
    if (again) return;

    const rec = new Speech();
    rec.lang = 'ne-NP';
    rec.onresult = e => {
      const text = e.results[0][0].transcript.trim();
      input.value = input.value ? input.value + ' ' + text : text;
    };
    const done = message => {
      mic.classList.remove('on');
      micStatus.textContent = message;
      session = null;
    };
    rec.onerror = e => {
      rec.onend = null;
      done(e.error === 'not-allowed' ? 'माइक्रोफोन प्रयोग गर्ने अनुमति दिनुहोस्।' : 'आवाज बुझ्न सकिएन। फेरि प्रयास गर्नुहोस्।');
    };
    rec.onend = () => done('');
    try {
      rec.start();
      session = { rec, mic };
      mic.classList.add('on');
      micStatus.textContent = 'सुन्दै छु… बोल्नुहोस्।';
    } catch (e) {
      micStatus.textContent = 'माइक्रोफोन सुरु हुन सकेन।';
    }
  }

  /** Wire up a dynamic multi-row list modal with voice input. */
  function listModal({ id, openId, listId, addId, statusId, label, key, field }) {
    const dialog = document.getElementById(id);
    const modalForm = document.getElementById(id + 'Form');
    const list = document.getElementById(listId);
    const status = document.getElementById(statusId);

    function addRow(value = '') {
      const row = document.createElement('div');
      row.className = 'office';
      const input = document.createElement('input');
      input.name = 'item';
      input.value = value;
      input.setAttribute('aria-label', label);
      input.placeholder = label;
      input.required = !list.children.length;

      const fieldWrap = document.createElement('div');
      fieldWrap.className = 'field';
      const mic = document.createElement('button');
      mic.type = 'button';
      mic.className = 'mic';
      mic.setAttribute('aria-label', 'बोलेर लेख्नुहोस्');
      mic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg>';
      mic.addEventListener('click', () => listen(input, mic, status));
      fieldWrap.append(mic, input);
      row.append(fieldWrap);

      if (list.children.length) {
        const del = document.createElement('button');
        del.type = 'button';
        del.textContent = '×';
        del.setAttribute('aria-label', 'हटाउनुहोस्');
        del.addEventListener('click', () => { stopListening(); row.remove(); });
        row.append(del);
      }
      list.append(row);
      return input;
    }

    document.getElementById(openId).addEventListener('click', () => {
      let data = {};
      try { data = JSON.parse(window.store.getItem(key)) || {}; } catch (e) {}
      if (data.day !== today()) data = {};
      modalForm.reset();
      status.textContent = '';
      list.replaceChildren();
      (data[field] && data[field].length ? data[field] : ['']).forEach(v => addRow(v));
      modalForm.elements.hours.value = data.hours || '';
      modalForm.elements.minutes.value = data.minutes || '';
      dialog.showModal();
    });

    document.getElementById(addId).addEventListener('click', () => addRow().focus());
    document.getElementById(id + 'Cancel').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', stopListening);

    modalForm.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(modalForm);
      const data = {
        [field]: f.getAll('item').map(v => v.trim()).filter(Boolean),
        hours: f.get('hours'),
        minutes: f.get('minutes'),
        day: today()
      };
      recordWork(dialog.querySelector('h2').textContent, data[field].length, data.hours, data.minutes);
      try { window.store.setItem(key, JSON.stringify(data)); } catch (err) {}
      dialog.close();
    });
  }

  listModal({ id: 'monitor', openId: 'openMonitor', listId: 'offices', addId: 'addOffice', statusId: 'micStatus', label: 'कार्यालयको नाम', key: 'nvc-monitor', field: 'offices' });
  listModal({ id: 'report', openId: 'openReport', listId: 'topics', addId: 'addTopic', statusId: 'reportMicStatus', label: 'प्रतिवेदनको विषय', key: 'nvc-report', field: 'topics' });
  listModal({ id: 'meeting', openId: 'openMeeting', listId: 'meetings', addId: 'addMeeting', statusId: 'meetingMicStatus', label: 'बैठकको विषय', key: 'nvc-meeting', field: 'meetings' });
  listModal({ id: 'other', openId: 'openOther', listId: 'works', addId: 'addWork', statusId: 'otherMicStatus', label: 'कामको विवरण', key: 'nvc-other', field: 'works' });
  listModal({ id: 'tech', openId: 'openTech', listId: 'techList', addId: 'addTech', statusId: 'techMicStatus', label: 'कामको विवरण', key: 'nvc-tech', field: 'works' });
  listModal({ id: 'asset', openId: 'openAsset', listId: 'assetList', addId: 'addAsset', statusId: 'assetMicStatus', label: 'कामको विवरण', key: 'nvc-asset', field: 'works' });
})();
