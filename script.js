'use strict';

/* Symptom picker */
const parts = document.querySelectorAll('.part');
const answers = document.querySelectorAll('.answer');
const radios = document.querySelectorAll('[name="symptom"]');

function showSymptom(value) {
  parts.forEach((p) => p.classList.toggle('on', p.dataset.part === value));
  answers.forEach((a) => { a.hidden = a.dataset.for !== value; });
}
radios.forEach((r) => r.addEventListener('change', () => showSymptom(r.value)));
parts.forEach((p) => p.addEventListener('click', () => {
  document.querySelector(`[name="symptom"][value="${p.dataset.part}"]`).checked = true;
  showSymptom(p.dataset.part);
}));
showSymptom(document.querySelector('[name="symptom"]:checked').value);

/* Quote form: checks in the browser, sends nothing */
const form = document.getElementById('quote-form');
const summary = document.getElementById('summary');
const done = document.getElementById('done');

// Arabic-Indic and Persian digits become 0-9, so either keyboard works.
const toLatinDigits = (s) => s
  .replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x0660)
  .replace(/[\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) - 0x06F0);

function isPhone(raw) {
  const value = toLatinDigits(raw);
  if (!/^\+?[\d\s().-]+$/.test(value)) return false;
  const n = value.replace(/[^\d+]/g, '').replace(/^00/, '+');
  if (n.startsWith('+971')) return /^\+971(5\d{8}|[234679]\d{7})$/.test(n);
  if (n.startsWith('+')) return /^\+[1-9]\d{7,14}$/.test(n);
  return /^0(5\d{8}|[234679]\d{7})$/.test(n);
}

function isEmail(v) {
  return /^[^\s@.,;<>"()]+(\.[^\s@.,;<>"()]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(v);
}

// Each check returns an error message, or '' when the answer is fine.
const checks = {
  name: (v) => (v.length < 2 ? 'Enter your name' : ''),
  phone: (v) => (!v ? 'Enter your phone number' : isPhone(v) ? '' : 'Enter a full phone number, like 050 000 0000 or +44 20 0000 0000'),
  email: (v) => (!v ? 'Enter your email address' : isEmail(v) ? '' : 'Enter a full email address, like name@example.com'),
  service: (v) => (v ? '' : 'Choose a service, or "Not sure yet"'),
  units: (v) => {
    const n = toLatinDigits(v);
    if (!n) return 'Enter how many AC units you have';
    return /^\d+$/.test(n) && +n >= 1 && +n <= 200 ? '' : 'Enter a whole number from 1 to 200';
  },
  area: (v) => (v.length < 2 ? 'Enter your area or building name' : ''),
};

const valueOf = (name) => form.elements[name].value.trim();

function checkField(name) {
  const message = checks[name](valueOf(name));
  document.getElementById(`${name}-error`).textContent = message;
  if (message) form.elements[name].setAttribute('aria-invalid', 'true');
  else form.elements[name].removeAttribute('aria-invalid');
  return message;
}

Object.keys(checks).forEach((name) => {
  const input = form.elements[name];
  // Wait until the person leaves a filled field; then correct as they type.
  input.addEventListener('blur', () => { if (input.value.trim()) checkField(name); });
  input.addEventListener('input', () => { if (input.hasAttribute('aria-invalid')) checkField(name); });
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const errors = Object.keys(checks).map((name) => [name, checkField(name)]).filter(([, m]) => m);

  if (errors.length) {
    summary.querySelector('h3').textContent = errors.length === 1 ? 'One answer needs fixing' : `${errors.length} answers need fixing`;
    summary.querySelector('ul').replaceChildren(...errors.map(([name, message]) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `#${name}`;
      a.textContent = message;
      a.addEventListener('click', (e) => { e.preventDefault(); form.elements[name].focus(); });
      li.append(a);
      return li;
    }));
    summary.hidden = false;
    summary.focus();
    return;
  }

  summary.hidden = true;
  const labels = { name: 'Name', phone: 'Phone', email: 'Email', service: 'Service', units: 'AC units', area: 'Area', details: 'Details' };
  done.querySelector('dl').replaceChildren(...Object.keys(labels).filter(valueOf).map((name) => {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = labels[name];
    dd.textContent = valueOf(name); // textContent, so typed HTML stays plain text
    row.append(dt, dd);
    return row;
  }));
  form.hidden = true;
  done.hidden = false;
  done.querySelector('h3').focus();
});

document.getElementById('again').addEventListener('click', () => {
  form.reset();
  done.hidden = true;
  form.hidden = false;
  form.elements.name.focus();
});

// "Quote for ..." buttons preselect the service.
document.querySelectorAll('[data-service]').forEach((link) => link.addEventListener('click', () => {
  if (form.hidden) document.getElementById('again').click();
  form.elements.service.value = link.dataset.service;
  checkField('service');
}));

form.noValidate = true;
form.querySelector('[type="submit"]').disabled = false;
