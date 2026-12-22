'use strict';
async function showQR() {
  const { base } = await (await fetch('/api/state')).json();
  el('note').textContent =
    new URL(base).hostname === '127.0.0.1'
      ? 'Local links work only on this computer. For phone scans, start the server with --lan on trusted Wi-Fi.'
      : 'Scan on the same Wi-Fi to start at the indicated room.';
  for (const id of Object.keys(defaults)) {
    const room = numberOf(id),
      name = id === 'gate' ? 'Main entrance' : 'Room ' + room;
    const card = document.createElement('article');
    card.className = 'card';
    const heading = document.createElement('h2');
    heading.textContent = 'Kothay Ki · ' + name;
    const img = new Image();
    img.src = '/qr.svg?room=' + room;
    img.alt = name + ' QR code';
    const a = document.createElement('a');
    a.href = base + '#' + room;
    a.textContent = a.href;
    card.append(heading, img, a);
    el('codes').append(card);
  }
}
el('print').onclick = () => window.print();
showQR().catch(() => (el('note').textContent = 'Start the server and try again.'));
