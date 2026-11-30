/* Реєстрація на інтенсив (<form data-reg-form data-event="slug">).
   - при завантаженні питаємо в API кількість вільних місць і показуємо її; якщо місць немає
     або подія минула — ховаємо форму й пояснюємо чому;
   - submit: перевірка тими ж правилами, що й на головній, → POST на API;
   - помилки сервера (місця скінчились, контакт уже зареєстровано) показуємо людським текстом. */

import { qs } from '../core/dom.js';
import { createSubmitter, SLOW_SERVER_MESSAGE } from '../core/submit.js';
import { checkShortForm } from '../domain/validation.js';
import { getEvent, registerForEvent } from '../services/api.js';
import { plural } from '../utils/format.js';

const seatsText = (n) => 'Залишилось ' + n + ' ' + plural(n, 'місце', 'місця', 'місць');

export function initEventRegistration() {
  const form = qs('[data-reg-form]');
  if (!form) return;

  const slug = form.dataset.event;
  const el = {
    seats: qs('[data-reg-seats]'),
    error: qs('[data-reg-error]', form),
    submit: qs('[data-reg-submit]', form),
    label: qs('[data-reg-submit-label]', form),
    success: qs('[data-reg-success]'),
    closed: qs('[data-reg-closed]'),
    name: form.elements.name,
    contact: form.elements.contact,
    consent: form.elements.consent
  };

  function close(message) {
    form.hidden = true;
    el.closed.textContent = message;
    el.closed.hidden = false;
  }

  function showSeats(event) {
    if (event.seatsLeft <= 0) {
      el.seats.textContent = 'Усі місця зайняті';
      close('На жаль, вільних місць уже немає. Стеж за новими інтенсивами!');
    } else if (!event.registrationOpen) {
      el.seats.textContent = 'Реєстрацію закрито';
      close('Реєстрацію закрито — інтенсив уже відбувся.');
    } else {
      el.seats.textContent = seatsText(event.seatsLeft) + ' з ' + event.capacity;
    }
  }

  // Якщо сервер недоступний — лишаємо загальний текст, форма все одно працює
  getEvent(slug).then(showSeats).catch(() => {});

  function fail(field, message) {
    el.error.textContent = message;
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    }
  }

  [el.name, el.contact].forEach((input) => input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    el.error.textContent = '';
  }));

  const submitter = createSubmitter({
    button: el.submit,
    label: el.label,
    idleText: 'Зареєструватися',
    onSlow: () => { el.error.textContent = SLOW_SERVER_MESSAGE; }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (submitter.busy) return;

    const checked = checkShortForm({ name: el.name.value, contact: el.contact.value, consent: el.consent.checked });
    if (checked.field) return fail(el[checked.field], checked.message);
    el.contact.value = checked.contact;
    el.error.textContent = '';

    submitter.run(register);
  });

  async function register() {
    try {
      const result = await registerForEvent(slug, {
        name: el.name.value,
        age: form.elements.age.value,
        who: form.elements.who.value,
        contact: el.contact.value,
        consent: el.consent.checked,
        website: form.elements.website ? form.elements.website.value : ''
      });
      el.error.textContent = '';
      form.reset();
      form.hidden = true;
      el.success.hidden = false;
      el.success.focus();
      if (typeof result.seatsLeft === 'number') el.seats.textContent = seatsText(result.seatsLeft);
    } catch (error) {
      if (error.code === 'EVENT_FULL' || error.code === 'REGISTRATION_CLOSED') return close(error.message);
      const fields = error.fields || {};
      if (fields.name) return fail(el.name, fields.name);
      if (fields.contact || error.code === 'ALREADY_REGISTERED') return fail(el.contact, fields.contact || error.message);
      const first = Object.values(fields)[0];
      fail(null, first ? 'Не вдалося надіслати: ' + first : error.message);
    }
  }
}
