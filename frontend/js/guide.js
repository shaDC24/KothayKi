'use strict';
let rooms = structuredClone(defaults);
let origin = 'gate',
  service = services[0],
  current = 0,
  previewStep = null;
let overrides = {},
  active = [],
  signature = null,
  skipLibrary = false,
  accountsFirst = false;
const offline = location.protocol === 'file:';
const roomName = (id) => rooms[id][0] + (rooms[id][1] ? ' · ' + rooms[id][1] : '');
const position = (id) => clean(rooms[id][1]) || 'gate';
const occupant = (room) => Object.keys(rooms).find((id) => position(id) === room) || 'gate';
function setOrigins() {
  el('origin').replaceChildren(
    ...Object.keys(defaults).map(
      (id) => new Option(roomName(occupant(numberOf(id))), numberOf(id)),
    ),
  );
  el('origin').value = position(origin);
}
function draw(target) {
  const [, , x1, y1] = rooms[origin],
    [, , x2, y2] = rooms[target];
  const same = origin === target;
  const turn =
    x1 === x2 ? 'Continue straight' : x1 < x2 ? 'Head right on the map' : 'Head left on the map';
  const text = same
    ? 'You are already at your destination.'
    : `From ${roomName(origin)}, enter the corridor. ${turn} to ${roomName(target)}.`;
  el('direction').textContent = text;
  const cells = Object.entries(rooms)
    .filter(([id]) => id !== 'gate')
    .map(([id, [name, no, x, y]]) => {
      const top = y < 150 ? 20 : 191,
        end = id === target,
        start = id === origin;
      return `<g transform="translate(${x} ${top})">
   <rect x="-74" width="148" height="89" rx="9" fill="${end ? '#ffebd5' : start ? '#e3f0ff' : '#fff'}" stroke="${end ? '#d35a1a' : start ? '#2274d4' : '#c8d9d0'}" stroke-width="2"/>
   <text text-anchor="middle" fill="${end ? '#923708' : '#24443c'}" font-size="19" font-weight="bold" y="40">${name}</text>
   <text text-anchor="middle" font-size="17" fill="#446359" y="66">${no}</text></g>`;
    })
    .join('');
  el('plan').innerHTML = `<title id="description">${text}</title>
 <rect x="10" y="8" width="520" height="284" rx="12" fill="#e3ede8"/>
 <path d="M10 150H530 M270 150V292" stroke="#fff" stroke-width="53"/>
 ${cells}
 <text x="270" y="276" font-size="18" text-anchor="middle" fill="#294b45">Main entrance</text>
 <path d="M${x1} ${y1} V150 H${x2} V${y2}" fill="none" stroke="#006953" stroke-width="6" stroke-dasharray="9 6" stroke-linejoin="round" opacity="${same ? 0 : 1}"/>
 <circle cx="${x1}" cy="${y1}" r="11" fill="#2274d4" stroke="white" stroke-width="3"/>
 <circle cx="${x2}" cy="${y2}" r="${same ? 5 : 11}" fill="#d35a1a" stroke="white" stroke-width="3"/>`;
}
// Fit a small local nearest-neighbour index from service and office names.
// Weighted character trigrams tolerate misspellings without sending queries off-device.
const normalize = (s) =>
  clean(s)
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim();
const examples = [
  ...services.flatMap((item) =>
    [item.label, item.title, ...item.keys].map((key) => ({ key: normalize(key), item })),
  ),
  ...Object.entries(places).flatMap(([id, keys]) =>
    [defaults[id][0], ...keys].map((key) => ({ key: normalize(key), id })),
  ),
];
function grams(s) {
  const parts = new Set();
  for (let i = 0; i < s.length - 2; i++) parts.add(s.slice(i, i + 3));
  return parts;
}
const frequencies = new Map();
for (const example of examples) {
  example.tokens = grams(example.key);
  for (const t of example.tokens) frequencies.set(t, (frequencies.get(t) || 0) + 1);
}
function weight(tokens) {
  let n = 0;
  for (const t of tokens)
    n += 1 + Math.log((examples.length + 1) / ((frequencies.get(t) || 0) + 1));
  return n;
}
function match(value) {
  const q = normalize(value);
  if (!q) return null;
  const exact = examples.find((e) => (' ' + q + ' ').includes(' ' + e.key + ' '));
  if (exact) return exact;
  const number = q.match(/(?:^| )(10[1-5])(?: |$)/);
  if (number) return { id: occupant(number[1]) };
  let best = null,
    score = 0.58;
  for (const word of q.split(' ')) {
    if (word.length < 5) continue;
    const tokens = grams(word);
    for (const example of examples) {
      if (example.key.length < 5) continue;
      const common = [...tokens].filter((t) => example.tokens.has(t));
      const similarity = weight(common) / Math.sqrt(weight(tokens) * weight(example.tokens));
      if (common.length >= 3 && similarity > score) {
        score = similarity;
        best = { ...example, guess: true };
      }
    }
  }
  return best;
}
function choose(item) {
  service = item;
  current = 0;
  previewStep = null;
  skipLibrary = false;
  accountsFirst = false;
  el('message').textContent = '';
  render();
}
function lookup(value) {
  const result = match(value);
  if (!result) {
    el('message').textContent =
      'No match. Try a service or room number. The previous result is still shown.';
    return;
  }
  choose(
    result.item || {
      id: result.id,
      title: rooms[result.id][0],
      steps: [[result.id, 'Go to this location']],
    },
  );
  if (result.guess) el('message').textContent = 'Did you mean “' + service.title + '”?';
}
// Map units on a single corridor. In this demo either clearance may come first.
// Only re-order pending tasks. Once one clearance is complete its order is fixed.
function pathCost(stops) {
  let cost = 0;
  for (let i = 1; i < stops.length; i++) {
    const [, , x, y] = rooms[stops[i - 1]],
      [, , u, v] = rooms[stops[i]];
    if (stops[i - 1] !== stops[i]) cost += Math.abs(y - 150) + Math.abs(u - x) + Math.abs(v - 150);
  }
  return cost;
}
function tasks() {
  const list = service.steps.slice();
  if (service.key !== 'certificate') return list;
  if (skipLibrary) return list.filter(([id]) => id !== 'library');
  if (current < 2) {
    const start = current === 0 ? 'student' : origin;
    const cost = (a, b) => pathCost([start, a, b, 'registrar']);
    accountsFirst = cost('accounts', 'library') < cost('library', 'accounts');
  }
  if (accountsFirst) [list[1], list[2]] = [list[2], list[1]];
  return list;
}
function render() {
  setOrigins();
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  el('speak').textContent = 'Listen';
  el('speechStatus').textContent = '';
  const list = tasks(),
    total = list.length,
    done = current >= total;
  const shown = previewStep ?? current;
  el('title').textContent = service.title;
  el('count').textContent = done ? 'Complete' : `Step ${current + 1} of ${total}`;
  el('docs').textContent = service.docs
    ? 'Bring · ' + (overrides[service.key] || service.docs)
    : 'Office location';
  el('custom').replaceChildren();
  if (service.key === 'certificate' && current <= 1) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = skipLibrary;
    box.onchange = () => {
      skipLibrary = box.checked;
      previewStep = null;
      render();
      el('custom').querySelector('input')?.focus();
    };
    label.append(box, 'I already have library clearance');
    el('custom').append(label);
    if (!skipLibrary) {
      const note = document.createElement('p');
      note.className = 'small';
      note.textContent = accountsFirst
        ? 'Visit Accounts first for a shorter walk.'
        : 'The order of the two clearances follows the shorter route.';
      el('custom').append(note);
    }
  }
  [...el('options').children].forEach((button, i) =>
    button.setAttribute('aria-pressed', services[i] === service),
  );
  el('steps').replaceChildren(
    ...list.map(([id, task], i) => {
      const button = document.createElement('button');
      button.className = 'step' + (i < current ? ' checked' : '');
      button.setAttribute('aria-current', i === current ? 'step' : 'false');
      button.setAttribute('aria-pressed', shown === i);
      button.innerHTML = `<b>${i < current ? '✓' : i + 1}</b><span><strong>${task}</strong><span class="detail">${roomName(id)}${id === 'gate' ? '' : ' · 9 AM – 4 PM'}</span></span>`;
      button.onclick = () => {
        previewStep = i === current || i === previewStep ? null : i;
        render();
        el('steps').children[i].focus({ preventScroll: true });
        if (matchMedia('(max-width:900px)').matches) el('plan').scrollIntoView({ block: 'center' });
      };
      return button;
    }),
  );
  const preview = previewStep !== null;
  el('next').hidden = done || preview;
  el('next').textContent = current === total - 1 ? 'Finish' : 'Complete step →';
  el('back').hidden = el('previewLabel').hidden = !preview;
  el('previewLabel').textContent =
    'Previewing step ' + (shown + 1) + '. Your progress has not changed.';
  draw(list[shown]?.[0] || origin);
  if (done && !preview)
    el('direction').textContent = 'All steps complete. Search for another service above.';
  el('notice').hidden = !active.length;
  el('notice').textContent = active
    .map(
      (n) =>
        `Room change · ${roomName(baseOffice(n.a))} and ${roomName(baseOffice(n.b))}${n.end ? ' through ' + n.end : ''}.`,
    )
    .join(' ');
}
function applyNotices(notices) {
  // Keep the physical origin fixed even when offices move.
  const physical = position(origin);
  active = notices;
  rooms = structuredClone(defaults);
  for (const n of notices) {
    const a = baseOffice(n.a),
      b = baseOffice(n.b);
    rooms[a] = [defaults[a][0], ...defaults[b].slice(1)];
    rooms[b] = [defaults[b][0], ...defaults[a].slice(1)];
  }
  origin = occupant(physical);
  render();
}
let fetching = false;
async function refresh() {
  if (offline || fetching) return;
  fetching = true;
  try {
    const r = await fetch('/api/state', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw Error();
    const data = await r.json(),
      json = JSON.stringify(data);
    el('connection').hidden = true;
    if (json !== signature) {
      overrides = data.docs;
      if (signature !== null) previewStep = null;
      el('adminLink').hidden = !data.admin;
      el('qrLink').hidden = false;
      applyNotices(data.notices);
      signature = json;
    }
  } catch {
    el('connection').hidden = false;
    el('connection').textContent = 'Cannot reach the server. Room assignments may be outdated.';
  } finally {
    fetching = false;
  }
}
function readOrigin() {
  const id = location.hash.slice(1);
  origin = Object.hasOwn(rooms, id) ? id : occupant(id);
  choose(service);
}
el('search').onsubmit = (e) => {
  e.preventDefault();
  lookup(el('query').value);
};
for (const item of services) {
  const button = document.createElement('button');
  button.textContent = item.label;
  button.onclick = () => {
    el('query').value = '';
    choose(item);
  };
  el('options').append(button);
}
el('origin').onchange = (e) => {
  origin = occupant(e.target.value);
  previewStep = null;
  render();
};
el('next').onclick = () => {
  const step = tasks()[current];
  if (step && previewStep === null) {
    origin = step[0];
    current++;
    render();
  }
};
el('back').onclick = () => {
  previewStep = null;
  render();
};
el('reset').onclick = readOrigin;
if (offline) {
  el('move').hidden = false;
  el('move').onclick = () => {
    applyNotices(active.length ? [] : [{ a: '104', b: '105' }]);
    el('move').textContent = active.length ? 'Undo office move' : 'Simulate an office move';
  };
} else {
  refresh();
  setInterval(refresh, 15000);
  window.addEventListener('focus', refresh);
}
setupVoice(lookup, () =>
  [
    service.title,
    el('docs').textContent,
    tasks()[previewStep ?? current]?.[1],
    el('direction').textContent,
  ]
    .filter(Boolean)
    .join('. '),
);
addEventListener('hashchange', readOrigin);
readOrigin();
