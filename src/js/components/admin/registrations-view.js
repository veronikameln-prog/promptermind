/* Розділ «Реєстрації на інтенсив»: список і видалення (місце звільняється).
   У демо-режимі кнопки «Видалити» немає — сервер усе одно відповів би 403. */

import { qs, cloneTemplate } from '../../core/dom.js';
import { adminListRegistrations, adminDeleteRegistration } from '../../services/api.js';
import { registrationMeta, seatsSummaryText } from './labels.js';

/**
 * @param {object} deps
 * @param {(fn: Function, ...args: any[]) => Promise<any>} deps.call
 * @param {{ isDemo(): boolean }} deps.session
 */
export function createRegistrationsView({ call, session }) {
  const el = {
    view: qs('[data-view="registrations"]'),
    title: qs('[data-reg-title]'),
    seats: qs('[data-reg-seats]'),
    list: qs('[data-reg-list]'),
    template: qs('[data-reg-template]')
  };

  function bindDelete(button, reg) {
    if (session.isDemo()) {
      button.remove();
      return;
    }
    button.setAttribute('aria-label', 'Видалити реєстрацію: ' + reg.name);
    button.addEventListener('click', async () => {
      if (!window.confirm('Видалити реєстрацію «' + reg.name + ' (' + reg.contact + ')»? Місце звільниться.')) return;
      button.disabled = true;
      try {
        await call(adminDeleteRegistration, reg.id);
        load();
      } catch {
        button.disabled = false;
      }
    });
  }

  function render(reg) {
    const item = cloneTemplate(el.template);
    qs('[data-reg-name]', item).textContent = reg.name + ', ' + reg.age + ' р.';
    qs('[data-reg-meta]', item).textContent = registrationMeta(reg);
    bindDelete(qs('[data-reg-delete]', item), reg);
    return item;
  }

  function emptyItem() {
    const empty = document.createElement('li');
    empty.className = 'rounded-2xl bg-white p-4 text-sm text-gray-600 shadow-soft';
    empty.textContent = 'Реєстрацій поки немає.';
    return empty;
  }

  async function load() {
    try {
      const { event, items } = await call(adminListRegistrations, el.view.dataset.event);
      el.title.textContent = event.title;
      el.seats.textContent = seatsSummaryText(event, items.length);
      el.list.replaceChildren(...(items.length ? items.map(render) : [emptyItem()]));
    } catch {
      /* помилку вже показала обгортка call */
    }
  }

  return { load };
}
