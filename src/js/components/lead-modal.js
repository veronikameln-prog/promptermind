/* Вікно заявки (<dialog data-lead-modal>).
   Кнопки з data-lead="trial|consult|project|order" відкривають його замість переходу до #contact.
   data-lead-module / data-lead-project підставляють вибір у форму; data-lead="order" показує
   весь план навчання — його беремо прямо зі стору курсу.
   Заявка йде на API (services/leads-api.js) як type: 'trial'; для «Оформлення курсу» додаємо план —
   сервер сам перераховує ціну, тож суму з браузера не довіряємо й не надсилаємо. */

import { qs, qsa, cloneTemplate } from '../core/dom.js';
import { rules, normalizePhone } from '../domain/validation.js';
import { courseStore, selectPlan } from '../store/course-store.js';
import { orderSummaryRows } from '../domain/plan-summary.js';
import { sendLead, SLOW_AFTER_MS } from '../services/leads-api.js';

// Порядок опцій у <select> → значення для API
const WHO = ['student', 'parent'];
const MODULES = ['unknown', 'start', 'bots', 'prompting'];

/** План з калькулятора у форматі API: лише те, що обрав користувач */
function planPayload() {
  const state = courseStore.getState();
  return {
    modules: state.modules,
    lessonsPerWeek: state.lessonsPerWeek.raw,
    students: state.students.raw,
    extras: Object.keys(state.extras).filter((key) => state.extras[key]),
    promoCode: state.promoCode || undefined
  };
}

const COPY = Object.freeze({
  trial: { badge: 'Безкоштовно', title: 'Запис на пробний урок', text: 'Наставник напише протягом робочого дня й підбере зручний час.' },
  consult: { badge: 'Консультація', title: 'Поставити питання наставнику', text: 'Розкажи, що цікавить, — наставник відповість і допоможе обрати модуль.' },
  project: { badge: 'Проєкт', title: 'Хочу такий проєкт', text: 'Почнемо з безкоштовного пробного уроку в модулі, де створюють цей проєкт.' },
  order: { badge: 'Заявка на курс', title: 'Оформлення курсу', text: 'Перевір свій вибір — наставник підтвердить розклад і надішле реквізити.' }
});

export function initLeadModal() {
  const modal = qs('[data-lead-modal]');
  if (!modal || typeof modal.showModal !== 'function') return;

  const form = qs('[data-lead-form]', modal);
  const el = {
    badge: qs('[data-lead-badge]', modal),
    title: qs('[data-lead-title]', modal),
    text: qs('[data-lead-text]', modal),
    summary: qs('[data-lead-summary]', modal),
    rowTemplate: qs('[data-lead-row-template]', modal),
    fields: qs('[data-lead-fields]', modal),
    moduleField: qs('[data-lead-module-field]', modal),
    success: qs('[data-lead-success]', modal),
    error: qs('[data-lead-error]', modal),
    name: form.elements.name,
    contact: form.elements.contact,
    module: form.elements.module,
    consent: form.elements.consent,
    who: form.elements.who,
    age: form.elements.age,
    honeypot: form.elements.website,
    submit: qs('[type="submit"]', form)
  };

  let opener = null;
  let withPlan = false; // заявка «Оформлення курсу» — надсилаємо план
  let isSubmitting = false;

  function renderSummary(rows) {
    el.summary.replaceChildren(...rows.map(([label, value]) => {
      const line = cloneTemplate(el.rowTemplate);
      qs('[data-row-label]', line).textContent = label;
      qs('[data-row-value]', line).textContent = value;
      return line;
    }));
    el.summary.hidden = rows.length === 0;
  }

  function selectModule(title) {
    const option = Array.from(el.module.options).find((o) => o.text === title);
    el.module.selectedIndex = option ? option.index : 0;
  }

  /** Що показати у вікні для конкретної кнопки */
  function contentFor(trigger) {
    const type = COPY[trigger.dataset.lead] ? trigger.dataset.lead : 'trial';
    if (type === 'project') {
      return { type, rows: [['Проєкт', trigger.dataset.leadProject], ['Модуль', trigger.dataset.leadModule]], module: trigger.dataset.leadModule };
    }
    if (type === 'order') return { type, rows: orderSummaryRows(selectPlan()), module: '' };
    return { type, rows: [], module: '' };
  }

  function open(trigger) {
    const content = contentFor(trigger);
    const copy = COPY[content.type];
    el.badge.textContent = copy.badge;
    el.title.textContent = copy.title;
    el.text.textContent = copy.text;

    renderSummary(content.rows);
    selectModule(content.module);
    el.moduleField.hidden = content.type === 'order'; // модулі вже обрано в плані
    withPlan = content.type === 'order' && content.rows.length > 0;

    el.fields.hidden = false;
    el.success.hidden = true;
    el.error.textContent = '';
    opener = trigger;
    modal.showModal();
    el.name.focus();
  }

  function fail(field, message) {
    el.error.textContent = message;
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-lead]');
    if (!trigger || trigger.getAttribute('aria-disabled') === 'true') return;
    event.preventDefault();
    open(trigger);
  });

  qsa('[data-lead-close]', modal).forEach((btn) => btn.addEventListener('click', () => modal.close()));

  // Клік по затемненню поза вікном теж закриває
  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.close();
  });

  modal.addEventListener('close', () => {
    if (opener) opener.focus();
  });

  [el.name, el.contact].forEach((input) => {
    input.addEventListener('input', () => {
      input.removeAttribute('aria-invalid');
      el.error.textContent = '';
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    // Ті самі правила, що й у формі зворотного зв'язку (domain/validation.js)
    const nameError = rules.name(el.name.value);
    if (nameError) return fail(el.name, nameError);
    const contactError = rules.contact(el.contact.value);
    if (contactError) return fail(el.contact, contactError);
    if (!el.contact.value.trim().startsWith('@')) el.contact.value = normalizePhone(el.contact.value);
    el.name.removeAttribute('aria-invalid');
    el.contact.removeAttribute('aria-invalid');
    const consentError = rules.consent(el.consent.checked);
    if (consentError) return fail(el.consent, consentError);
    if (isSubmitting) return; // захист від повторного натискання

    send();
  });

  function setSubmitting(busy) {
    isSubmitting = busy;
    el.submit.disabled = busy;
    el.submit.textContent = busy ? 'Надсилаємо…' : 'Надіслати заявку';
    if (busy) el.submit.setAttribute('aria-busy', 'true');
    else el.submit.removeAttribute('aria-busy');
  }

  async function send() {
    setSubmitting(true);
    el.error.textContent = '';
    const slowTimer = window.setTimeout(() => {
      el.error.textContent = 'Сервер прокидається після перерви — це може зайняти до хвилини…';
    }, SLOW_AFTER_MS);

    try {
      await sendLead({
        type: 'trial',
        name: el.name.value,
        who: WHO[el.who.selectedIndex] || 'student',
        age: el.age.value,
        contact: el.contact.value.trim(),
        module: withPlan ? 'unknown' : MODULES[el.module.selectedIndex] || 'unknown',
        consent: el.consent.checked,
        plan: withPlan ? planPayload() : undefined,
        website: el.honeypot ? el.honeypot.value : ''
      });
      el.error.textContent = '';
      el.fields.hidden = true;
      el.summary.hidden = true;
      el.success.hidden = false;
      form.reset();
      qs('[data-lead-close]', el.success).focus();
    } catch (error) {
      const fieldErrors = error.fields || {};
      const target = fieldErrors.name ? el.name : fieldErrors.contact ? el.contact : null;
      const first = Object.values(fieldErrors)[0];
      if (target) fail(target, fieldErrors.name || fieldErrors.contact);
      else el.error.textContent = first ? 'Не вдалося надіслати: ' + first : error.message;
    } finally {
      window.clearTimeout(slowTimer);
      setSubmitting(false);
    }
  }
}
