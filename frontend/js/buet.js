'use strict';
// Independent snapshot of BUET Controller of Examinations guidance, 2026-12-22.
// These are collection rooms, not application counters or physical coordinates.
const el = (id) => document.getElementById(id);
const services = {
  transcript: {
    title: 'Transcript',
    keys: ['transcript', 'trancript'],
    ug: '309',
    pg: '306',
    items: ['Original provisional pass certificate (PPC)', 'National ID or passport'],
  },
  ppc: {
    title: 'Provisional certificate',
    keys: ['ppc', 'provisional'],
    ug: '310',
    pg: '306',
    items: ['Original testimonial', 'SSC certificate', 'National ID or passport'],
  },
  grade: {
    title: 'Grade sheet',
    keys: ['grade sheet', 'gradesheet', 'grade-sheet', 'marksheet'],
    ug: '308',
    pg: '308',
    items: ['Student ID, national ID or passport'],
  },
  recheck: {
    title: 'Grade recheck',
    keys: ['recheck', 're-check', 're check', 'review'],
  },
  certificate: {
    title: 'Original certificate',
    keys: ['original certificate', 'certificate'],
    ug: '310',
    pg: '306',
    items: [
      'Original provisional pass certificate (PPC)',
      'National ID or passport',
      'Gown slip, if required',
    ],
  },
};
const refs = {
  certificates: 'Applications and forms',
  'receiving-certificates': 'Collection rooms, hours and documents',
  'grade-recheck': 'Grade recheck requirements',
  contact: 'Office contacts',
};
let selected = 'transcript';
const program = el('program');
function display() {
  window.speechSynthesis?.cancel();
  el('speechStatus').textContent = '';
  el('speak').textContent = 'Listen';
  el('message').textContent = '';
  el('results').hidden = false;
  const service = services[selected],
    pg = program.value === 'pg';
  const original = selected === 'certificate',
    recheck = selected === 'recheck';
  const before = original && el('stage').value === 'before';
  for (const b of el('options').children) b.setAttribute('aria-pressed', b.value === selected);
  el('degree').textContent = program.selectedOptions[0].textContent;
  el('title').textContent = service.title;
  el('stageLabel').hidden = !original;
  el('biis').hidden = el('packing').hidden = recheck;
  const steps = [];
  if (recheck) {
    steps.push(
      'Prepare your grade sheet from the last term.',
      'Pay BDT 100 per course at Sonali Bank.',
      'Submit your application and grade sheet to the Controller of Examinations within one month of the result publication date.',
    );
  } else {
    steps.push('Sign in to BIIS to apply for your ' + service.title.toLowerCase() + '.');
    if (original) {
      if (before) {
        steps.push(
          'For urgent higher education requests, upload one PDF to BIIS with your PPC and evidence of urgency, such as an offer letter.',
          'Pay after approval. Processing may take up to 14 working days. Check your notification and approval status in BIIS before visiting.',
        );
      } else {
        steps.push(
          'Submit your PPC. The fee after convocation is BDT ' + (pg ? '3,500' : '3,000') + '.',
        );
      }
    } else {
      steps.push(
        'If you cannot apply online, see section ' +
          { transcript: '5.4', ppc: '5.3', grade: '5.6' }[selected] +
          ' in Applications and forms.',
      );
    }
    if (!before)
      steps.push('Once your document is ready, bring the items below during collection hours.');
  }
  const list = document.createElement('ol');
  for (const text of steps) {
    const row = document.createElement('li');
    row.textContent = text;
    list.append(row);
  }
  el('instructions').replaceChildren(list);
  const items = [...(service.items || [])];
  if (before) items[1] = 'Original national ID';
  el('items').replaceChildren();
  for (const item of items) {
    const label = document.createElement('label'),
      box = document.createElement('input');
    box.type = 'checkbox';
    box.onchange = progress;
    label.append(box, item);
    el('items').append(label);
  }
  progress();
  el('roomLabel').textContent = recheck ? 'Submit your application to' : 'Collection room';
  el('room').textContent = recheck
    ? 'Office of the Controller of Examinations'
    : 'Room ' + service[program.value];
  el('hours').textContent = recheck
    ? 'Deadline · Within one month of result publication'
    : 'Saturday through Wednesday, 2:00–3:45 PM, excluding holidays';
  el('help').textContent = recheck
    ? 'Confirm the room and submission hours with the office.'
    : 'If the room is closed, contact Room 203.';
  const sources = recheck
    ? ['grade-recheck', 'contact']
    : ['certificates', 'receiving-certificates', 'contact'];
  el('references').replaceChildren(
    ...sources.map((key) => {
      const link = document.createElement('a');
      link.href = 'https://coe.buet.ac.bd/' + key + '.html';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = refs[key] + ' ↗';
      return link;
    }),
  );
}
function progress() {
  const boxes = el('items').querySelectorAll('input');
  const count = [...boxes].filter((input) => input.checked).length;
  el('progress').textContent =
    count === boxes.length ? 'Checklist complete.' : `${count} of ${boxes.length} checked`;
}
function lookup(value) {
  const q = value.normalize('NFKC').toLowerCase().trim();
  const key = Object.keys(services).find((k) => services[k].keys.some((s) => q.includes(s)));
  if (!key || /duplicate|lost|verification|attestation/.test(q)) {
    window.speechSynthesis?.cancel();
    el('message').textContent =
      'No verified instructions for this request. Select one of the services above.';
    el('results').hidden = true;
    for (const b of el('options').children) b.setAttribute('aria-pressed', 'false');
    return;
  }
  if (/\b(pg|postgraduate|masters)\b/.test(q)) program.value = 'pg';
  else if (/\b(ug|undergraduate)\b/.test(q)) program.value = 'ug';
  selected = key;
  if (key === 'certificate') {
    if (/before/.test(q)) el('stage').value = 'before';
    else if (/after/.test(q)) el('stage').value = 'after';
  }
  display();
}
for (const [key, service] of Object.entries(services)) {
  const btn = document.createElement('button');
  btn.textContent = key === 'ppc' ? 'PPC' : service.title;
  btn.value = key;
  btn.onclick = () => {
    selected = key;
    el('query').value = '';
    display();
  };
  el('options').append(btn);
}
program.onchange = () => {
  el('query').value = '';
  if (!el('results').hidden) display();
};
el('stage').onchange = () => {
  el('query').value = '';
  display();
};
el('search').onsubmit = (e) => {
  e.preventDefault();
  lookup(el('query').value);
};
setupVoice(lookup, () =>
  ['degree', 'title', 'instructions', 'items', 'destination']
    .map((id) => el(id).innerText)
    .join('. '),
);
display();
