'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* Sample price list in AED: name, first unit, each extra unit */
const SERVICES = {
  clean: ['AC service', 180, 150],
  deep: ['Deep coil clean', 350, 300],
  duct: ['Duct cleaning', 450, 400],
  fault: ['Fault visit', 150, 0],
  leak: ['Leak check and refill', 320, 280],
  plan: ['Yearly plan', 320, 260],
};
const MAX_UNITS = 20;
const priceFor = (key, n) => SERVICES[key][1] + SERVICES[key][2] * (n - 1);
const aed = (n) => 'AED ' + n.toLocaleString('en-AE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const plural = (n) => `${n} unit${n === 1 ? '' : 's'}`;

/* Price table */
let tableUnits = 3;
function drawTable() {
  $('#table-units').textContent = tableUnits;
  $('#total-head').textContent = plural(tableUnits);
  $$('.prices tbody tr').forEach((tr) => {
    const cell = $('.total', tr);
    cell.textContent = aed(priceFor(tr.dataset.key, tableUnits));
    cell.dataset.label = plural(tableUnits);
  });
  $('[data-units="-1"]').disabled = tableUnits <= 1;
  $('[data-units="1"]').disabled = tableUnits >= MAX_UNITS;
}
$$('[data-units]').forEach((b) => b.addEventListener('click', () => {
  tableUnits = Math.min(MAX_UNITS, Math.max(1, tableUnits + Number(b.dataset.units)));
  drawTable();
}));
drawTable();

/* Dates are plain UTC days that stand for days in Dubai, so the visitor's own time zone never matters. */
const DAY = 864e5;
const today = (() => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dubai', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return Date.UTC(p.year, p.month - 1, p.day);
})();
const FIRST = today + DAY;
const LAST = today + 60 * DAY;
const fmt = (t, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(t);
const longDate = (t) => fmt(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = (t) => fmt(t, { weekday: 'long', day: 'numeric', month: 'long' });
const HOURS = [8, 10, 12, 14, 16];
const clock = (h) => `${h % 12 || 12}\u00a0${h < 12 ? 'am' : 'pm'}`;
const slotText = (h) => `${clock(h)} to ${clock(h + 2)}`;
// Sample availability: a fixed pattern, so a day always shows the same times.
const isTaken = (t, h) => (Math.floor(t / DAY) * 7 + h * 5) % 11 < 3;
const slotsOn = (t) => HOURS.filter((h) => !(fmt(t, { weekday: 'short' }) === 'Fri' && h === 12));
const isOpen = (t) => t >= FIRST && t <= LAST && new Date(t).getUTCDay() !== 0 && slotsOn(t).some((h) => !isTaken(t, h));

/* Booking */
const form = $('#book-form');
const panes = $$('.pane');
const state = { step: 0, reached: 0, date: null, slot: null };
const el = form.elements;
const latin = (s) => s.replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) - 0x6F0);
const val = (n) => (el[n].value || '').trim();
const unitCount = () => {
  const n = latin(val('units'));
  return /^\d+$/.test(n) && +n >= 1 && +n <= MAX_UNITS ? +n : 0;
};
const areaName = () => (val('area') === 'other' ? val('other') : val('area'));

function isPhone(raw) {
  const v = latin(raw);
  if (!/^\+?[\d\s().-]+$/.test(v)) return false;
  const n = v.replace(/[^\d+]/g, '').replace(/^00/, '+');
  if (n.startsWith('+971')) return /^\+971(5\d{8}|[234679]\d{7})$/.test(n);
  if (n.startsWith('+')) return /^\+[1-9]\d{7,14}$/.test(n);
  return /^0(5\d{8}|[234679]\d{7})$/.test(n);
}
const isEmail = (v) => /^[^\s@.,;<>"()]+(\.[^\s@.,;<>"()]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(v);

const checks = [
  { service: () => (val('service') ? '' : 'Choose a service. If you are not sure, choose Fault visit.') },
  {
    units: () => (unitCount() ? '' : `Enter a whole number from 1 to ${MAX_UNITS}.`),
    area: () => (val('area') ? '' : 'Choose your area.'),
    other: () => (val('area') === 'other' && val('other').length < 2 ? 'Enter the name of your area.' : ''),
  },
  {
    date: () => (state.date ? '' : 'Choose a day in the calendar.'),
    slot: () => (!state.date || state.slot !== null ? '' : 'Choose an arrival window for that day.'),
  },
  {
    name: () => (val('name').length < 2 ? 'Enter your full name.' : ''),
    phone: () => (!val('phone') ? 'Enter your mobile number.' : isPhone(val('phone')) ? '' : 'Enter a full number, like 050 000 0000 or +44 7700 900000.'),
    email: () => (!val('email') ? 'Enter your email address.' : isEmail(val('email')) ? '' : 'Enter a full email address, like name@example.com.'),
    address: () => (val('address').length < 2 ? 'Enter your building and apartment, or villa number.' : ''),
  },
];
function check(step, name) {
  const message = checks[step][name]();
  $(`#${name}-error`).textContent = message;
  const input = el[name];
  if (input && input.id) input.toggleAttribute('aria-invalid', false);
  if (input && input.id && message) input.setAttribute('aria-invalid', 'true');
  return message;
}
function focusOn(name) {
  if (name === 'service') $('[name=service]', form).focus();
  else if (name === 'date') ($('#days button[tabindex="0"]') || $('#next')).focus();
  else if (name === 'slot') $('#slots input:not(:disabled)').focus();
  else el[name].focus();
}
function validate(step) {
  if (!checks[step]) return true;
  const bad = Object.keys(checks[step]).filter((n) => check(step, n));
  $('#error-box').textContent = bad.length > 1 ? `${bad.length} answers need fixing before you continue.` : bad.length ? checks[step][bad[0]]() : '';
  if (bad.length) focusOn(bad[0]);
  return !bad.length;
}

function rows() {
  const n = unitCount();
  return [
    ['Service', val('service') && SERVICES[val('service')][0], 0],
    ['AC units', state.reached > 0 && n ? String(n) : '', 1],
    ['Area', areaName(), 1],
    ['Arrival', state.date && state.slot !== null ? `${shortDate(state.date)}, ${slotText(state.slot)}` : '', 2],
    ['Name', val('name'), 3], ['Mobile', val('phone'), 3], ['Email', val('email'), 3], ['Address', val('address'), 3], ['Notes', val('notes'), 3],
  ];
}
// textContent throughout, so anything typed stays plain text.
function fill(dl, list, onEdit) {
  dl.replaceChildren(...list.map(([label, value, step]) => {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    row.append(dt, dd);
    if (onEdit) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Edit';
      b.setAttribute('aria-label', `Edit ${label.toLowerCase()}`);
      b.addEventListener('click', () => show(step));
      row.append(b);
    }
    return row;
  }));
}
function costLines() {
  const key = val('service');
  const n = unitCount();
  if (!key || !n) return null;
  const net = priceFor(key, n);
  return [net, net * 0.05, net * 1.05];
}
function drawSummary() {
  const list = rows().slice(0, 4).map(([a, b]) => [a, b || 'Not chosen yet']);
  fill($('#summary'), list);
  $$('#summary div').forEach((d, i) => d.classList.toggle('empty', list[i][1] === 'Not chosen yet'));
  $('.summary').classList.toggle('blank', !val('service'));
  const cost = costLines();
  $('#sum').replaceChildren(...(cost ? [['Price before VAT', cost[0]], ['VAT 5%', cost[1]], ['Total', cost[2]]] : [['Total', null]]).map(([label, n], i, all) => {
    const p = document.createElement('p');
    if (i === all.length - 1) p.className = 'big';
    const a = document.createElement('span');
    const b = document.createElement('span');
    a.textContent = label;
    b.textContent = n === null ? '\u2013' : aed(n);
    p.append(a, b);
    return p;
  }));
}
function reviewRows() {
  const cost = costLines();
  return [...rows().filter((r) => r[1]), ['Total', `${aed(cost[2])} including VAT`, 0]];
}

function show(step, focus = true) {
  state.step = step;
  state.reached = Math.max(state.reached, step);
  panes.forEach((p, i) => { p.hidden = i !== step; });
  $('#error-box').textContent = '';
  $('#back').hidden = step === 0;
  $('#forward').textContent = step === 4 ? 'Confirm sample visit' : step === 3 ? 'Review visit' : 'Continue';
  $$('#progress li').forEach((li, i) => {
    const b = $('button', li);
    li.classList.toggle('past', i < step);
    b.disabled = i > state.reached;
    if (i === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    b.setAttribute('aria-label', `Step ${i + 1} of 5, ${['service', 'home', 'time', 'details', 'review'][i]}`);
  });
  if (step === 2) drawCalendar();
  if (step === 4) fill($('#review'), reviewRows(), true);
  drawSummary();
  if (focus) {
    $('h3', panes[step]).focus({ preventScroll: true });
    if (form.getBoundingClientRect().top < 72) $('#book-grid').scrollIntoView();
  }
}
// Moving forward stops at the first step that still needs an answer.
function goTo(target) {
  for (let i = state.step; i < target; i += 1) {
    if (!validate(i)) {
      if (i !== state.step) { show(i, false); validate(i); }
      return;
    }
  }
  show(target);
}
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (state.step < 4) { goTo(state.step + 1); return; }
  const bad = checks.findIndex((group) => Object.values(group).some((f) => f()));
  if (bad >= 0) { show(bad, false); validate(bad); return; }
  $('#done-title').textContent = `Sample complete: ${shortDate(state.date)}, ${slotText(state.slot)}`;
  fill($('#done-list'), reviewRows());
  $('#book-grid').hidden = true;
  $('#done').hidden = false;
  $('#done-title').focus({ preventScroll: true });
  $('#booking').scrollIntoView();
});
$('#back').addEventListener('click', () => show(state.step - 1));
$$('[data-go]').forEach((b) => b.addEventListener('click', () => {
  const i = Number(b.dataset.go);
  if (i > state.step) goTo(i); else show(i);
}));

function toggleOther() { $('#other-field').hidden = val('area') !== 'other'; }
function syncUnits() {
  const n = unitCount();
  $('[data-form-units="-1"]').disabled = n === 1;
  $('[data-form-units="1"]').disabled = n === MAX_UNITS;
}
$$('[data-form-units]').forEach((b) => b.addEventListener('click', () => {
  el.units.value = Math.min(MAX_UNITS, Math.max(1, (unitCount() || 1) + Number(b.dataset.formUnits)));
  check(1, 'units'); syncUnits(); drawSummary();
}));
form.addEventListener('input', (e) => {
  const name = e.target.name;
  if (name === 'area') toggleOther();
  if (name === 'units') syncUnits();
  if (name === 'service') { check(0, 'service'); $('#error-box').textContent = ''; }
  if (e.target.getAttribute('aria-invalid')) check(state.step, name);
  drawSummary();
});
form.addEventListener('focusout', (e) => {
  const name = e.target.name;
  if (checks[state.step] && checks[state.step][name] && e.target.id && e.target.value.trim()) check(state.step, name);
});

/* Calendar */
const monthOf = (t) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
const addMonth = (m, n) => { const d = new Date(m); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1); };
let firstOpen = FIRST;
while (!isOpen(firstOpen)) firstOpen += DAY;
let month = monthOf(firstOpen);

function drawCalendar(focusDate) {
  $('#month').textContent = fmt(month, { month: 'long', year: 'numeric' });
  $('#prev').disabled = month <= monthOf(FIRST);
  $('#next').disabled = month >= monthOf(LAST);
  const end = addMonth(month, 1);
  const body = $('#days');
  body.replaceChildren();
  const lead = (new Date(month).getUTCDay() + 6) % 7;
  let tr;
  let tabStop = focusDate || (state.date && monthOf(state.date) === month ? state.date : null);
  for (let t = month - lead * DAY, i = 0; t < end || i % 7; t += DAY, i += 1) {
    if (i % 7 === 0) { tr = document.createElement('tr'); body.append(tr); }
    const td = document.createElement('td');
    tr.append(td);
    if (t < month || t >= end) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = new Date(t).getUTCDate();
    b.dataset.t = t;
    b.disabled = !isOpen(t);
    b.setAttribute('aria-label', longDate(t) + (b.disabled ? ', not available' : ''));
    b.setAttribute('aria-pressed', String(t === state.date));
    if (!tabStop && !b.disabled) tabStop = t;
    b.tabIndex = t === tabStop ? 0 : -1;
    td.append(b);
  }
  if (focusDate) $(`#days [data-t="${focusDate}"]`).focus();
  drawSlots();
}
function drawSlots() {
  const box = $('#slots');
  $('#slot-title').textContent = state.date ? shortDate(state.date) : 'Arrival window';
  if (!state.date) return;
  box.replaceChildren(...slotsOn(state.date).map((h) => {
    const label = document.createElement('label');
    label.className = 'slot';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'slot';
    input.value = h;
    input.checked = state.slot === h;
    const text = document.createElement('span');
    text.textContent = slotText(h);
    label.append(input, text);
    if (isTaken(state.date, h)) {
      input.disabled = true;
      label.classList.add('taken');
      const note = document.createElement('span');
      note.textContent = 'Taken';
      label.append(note);
    }
    return label;
  }));
}
$('#days').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const t = Number(b.dataset.t);
  if (t !== state.date) {
    state.date = t;
    // Keep the chosen window if the new day also has it.
    if (state.slot !== null && (!slotsOn(t).includes(state.slot) || isTaken(t, state.slot))) state.slot = null;
  }
  $('#date-error').textContent = '';
  $('#slot-error').textContent = '';
  $('#error-box').textContent = '';
  drawCalendar(t);
  drawSummary();
});
$('#days').addEventListener('keydown', (e) => {
  const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (!move || !e.target.dataset.t) return;
  e.preventDefault();
  let t = Number(e.target.dataset.t) + move * DAY;
  while (t >= FIRST && t <= LAST && !isOpen(t)) t += move * DAY;
  if (t < FIRST || t > LAST) return;
  month = monthOf(t);
  drawCalendar(t);
});
$('#slots').addEventListener('change', (e) => {
  state.slot = Number(e.target.value);
  $('#slot-error').textContent = '';
  $('#error-box').textContent = '';
  drawSummary();
});
$('#prev').addEventListener('click', () => { month = addMonth(month, -1); drawCalendar(); });
$('#next').addEventListener('click', () => { month = addMonth(month, 1); drawCalendar(); });

/* Calendar file. Dubai is UTC+4 all year, so the times are written in UTC. */
function icsText() {
  const stamp = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const esc = (s) => s.replace(/\u00a0/g, ' ').replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const start = state.date + (state.slot - 4) * 36e5;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Synasit//Coilworth sample//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@coilworth.example`,
    `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(start + 72e5)}`,
    `SUMMARY:${esc(`Sample: Coilworth ${SERVICES[val('service')][0]}`)}`,
    `LOCATION:${esc(`${val('address')}, ${areaName()}, Dubai`)}`,
    `DESCRIPTION:${esc(`Sample entry from a demo site by Synasit. Coilworth is a fictional business and no visit is booked.\nAC units: ${unitCount()}\nArrival window: ${slotText(state.slot)}, Dubai time`)}`,
    'STATUS:TENTATIVE', 'TRANSP:TRANSPARENT', 'END:VEVENT', 'END:VCALENDAR',
  ];
  const enc = new TextEncoder();
  // Lines may be at most 75 bytes long; longer ones continue after a space.
  return lines.map((line) => {
    let out = '';
    let size = 0;
    for (const ch of line) {
      const n = enc.encode(ch).length;
      if (size + n > 74) { out += '\r\n '; size = 1; }
      out += ch;
      size += n;
    }
    return out;
  }).join('\r\n') + '\r\n';
}
$('#ics').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([icsText()], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'coilworth-sample-visit.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
function restart() {
  form.reset();
  Object.assign(state, { reached: 0, date: null, slot: null });
  month = monthOf(firstOpen);
  const p = document.createElement('p');
  p.className = 'hint';
  p.textContent = 'Choose a day to see its times.';
  $('#slots').replaceChildren(p);
  toggleOther(); syncUnits();
  $('#done').hidden = true;
  $('#book-grid').hidden = false;
}
$('#again').addEventListener('click', () => { restart(); show(0); });

/* Ways into the booking from elsewhere on the page */
$$('[data-pick]').forEach((a) => a.addEventListener('click', () => {
  if (!$('#done').hidden) restart();
  el.service.value = a.dataset.pick;
  check(0, 'service');
  show(0, false);
}));
$('#quick').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = e.target.elements;
  if (!$('#done').hidden) restart();
  el.service.value = q.service.value;
  el.units.value = q.units.value;
  el.area.value = q.area.value;
  toggleOther(); syncUnits();
  const ready = q.area.value && q.area.value !== 'other';
  if (ready) state.reached = Math.max(state.reached, 2);
  show(ready ? 2 : 1, false);
  $('#booking').scrollIntoView();
  $('h3', panes[state.step]).focus({ preventScroll: true });
});

/* The fixed mobile button steps aside while another booking button or the booking section is on screen. */
const inView = new Set();
const watcher = new IntersectionObserver((list) => {
  list.forEach((x) => (x.isIntersecting ? inView.add(x.target) : inView.delete(x.target)));
  $('#sticky').classList.toggle('away', inView.size > 0);
});
watcher.observe($('#hero-actions'));
watcher.observe($('#booking'));

/* Mobile menu closes after a choice, on Escape or on a tap outside. */
const menu = $('.menu');
document.addEventListener('click', (e) => { if (menu.open && (e.target.closest('.menu a') || !e.target.closest('.menu'))) menu.open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); } });

syncUnits();
toggleOther();
show(0, false);
