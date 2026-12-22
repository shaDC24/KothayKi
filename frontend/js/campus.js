'use strict';
const el = (id) => document.getElementById(id);
const clean = (value) => value.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

// Each office has a permanent ID. Its room and doorway can change together.
const defaults = {
  gate: ['Main entrance', '', 270, 231],
  student: ['Student Desk', '101', 100, 109],
  library: ['Library', '102', 270, 109],
  accounts: ['Accounts', '103', 440, 109],
  registrar: ['Registrar', '104', 100, 191],
  exam: ['Exam Office', '105', 440, 191],
};
const services = [
  {
    key: 'certificate',
    label: 'Certificate',
    title: 'Collect a certificate',
    docs: 'Student ID and registration card',
    keys: ['certificate', 'certificates', 'degree certificate'],
    steps: [
      ['student', 'Pick up the application form'],
      ['library', 'Get library clearance'],
      ['accounts', 'Check outstanding dues'],
      ['registrar', 'Submit the form and collect your certificate'],
    ],
  },
  {
    key: 'id',
    label: 'ID card',
    title: 'Replace a lost ID card',
    docs: 'Registration card and one photo',
    keys: ['id card', 'idcard', 'lost id', 'identity card', 'student id', 'replace id'],
    steps: [
      ['student', 'Report the loss'],
      ['accounts', 'Pay the replacement fee'],
      ['student', 'Show the receipt and apply for a new ID'],
    ],
  },
  {
    key: 'transcript',
    label: 'Transcript',
    title: 'Collect a transcript',
    docs: 'Student ID and a copy of your results',
    keys: ['transcript', 'transcripts', 'marksheet', 'mark sheet', 'academic record'],
    steps: [
      ['exam', 'Verify your results'],
      ['accounts', 'Pay the transcript fee'],
      ['registrar', 'Show the receipt and collect your transcript'],
    ],
  },
  {
    key: 'fee',
    label: 'Pay fees',
    title: 'Pay semester fees',
    docs: 'Student ID',
    keys: ['fee', 'fees', 'tuition', 'payment', 'pay semester dues'],
    steps: [['accounts', 'Pay the fee and collect your receipt']],
  },
  {
    key: 'book',
    label: 'Return books',
    title: 'Return library books',
    docs: 'Books and library card',
    keys: ['book', 'books', 'library clearance'],
    steps: [['library', 'Return your books at the counter']],
  },
];
const places = {
  gate: ['entrance', 'gate'],
  student: ['student services', 'student service', 'student affairs'],
  library: ['library'],
  accounts: ['accounts', 'account'],
  registrar: ['registrar', 'registration office'],
  exam: ['exam office', 'exam section', 'examinations'],
};
const numberOf = (id) => defaults[id][1] || 'gate';
const offices = Object.keys(defaults).filter((id) => id !== 'gate');
const baseOffice = (room) => offices.find((id) => numberOf(id) === room) || 'gate';
const labelOf = (room) =>
  room === 'gate' ? defaults.gate[0] : defaults[baseOffice(room)][0] + ' · ' + room;
