/* Реєстрація на інтенсив (<form data-reg-form data-event="slug">).
   - при завантаженні питаємо в API кількість вільних місць і показуємо її; якщо місць немає
     або подія минула — ховаємо форму й пояснюємо чому;
   - submit: перевірка тими ж правилами, що й на головній, → POST на API;
   - помилки сервера (місця скінчились, контакт уже зареєстровано) показуємо людським текстом. */

import { qs } from '../core/dom.js';
import { rules, normalizePhone } from '../domain/validation.js';
import { getEvent, registerForEvent, SLOW_AFTER_MS } from '../services/api.js';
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
  let isSubmitting = false;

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

  function setSubmitting(busy) {
    isSubmitting = busy;
    el.submit.disabled = busy;
    el.label.textContent = busy ? 'Надсилаємо…' : 'Зареєструватися';
    if (busy) el.submit.setAttribute('aria-busy', 'true');
    else el.submit.removeAttribute('aria-busy');
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nameError = rules.name(el.name.value);
    if (nameError) return fail(el.name, nameError);
    const contactError = rules.contact(el.contact.value);
    if (contactError) return fail(el.contact, contactError);
    if (!el.contact.value.trim().startsWith('@')) el.contact.value = normalizePhone(el.contact.value);
    const consentError = rules.consent(el.consent.checked);
    if (consentError) return fail(el.consent, consentError);

    setSubmitting(true);
    el.error.textContent = '';
    const slowTimer = window.setTimeout(() => {
      el.error.textContent = 'Сервер прокидається після перерви — це може зайняти до хвилини…';
    }, SLOW_AFTER_MS);

    try {
      const result = await registerForEvent(slug, {
        name: el.name.value,
        age: form.elements.age.value,
        who: form.elements.who.value,
        contact: el.contact.value.trim(),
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
    } finally {
      window.clearTimeout(slowTimer);
      setSubmitting(false);
    }
  });
}
