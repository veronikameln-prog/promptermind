/* Розділ «Заявки»: фільтри за статусом і типом, сторінки («Показати ще»), зміна статусу.
   Дані підставляємо лише через textContent — введене людьми ніколи не стає HTML. */

import { qs, qsa, cloneTemplate } from '../../core/dom.js';
import { adminListLeads, adminSetLeadStatus } from '../../services/api.js';
import { formatDateTime, leadDetails, leadTypeLabel, leadsSummaryText } from './labels.js';

/**
 * @param {object} deps
 * @param {(fn: Function, ...args: any[]) => Promise<any>} deps.call — запит з токеном (див. pages/admin.js)
 * @param {{ isDemo(): boolean }} deps.session
 */
export function createLeadsView({ call, session }) {
  const el = {
    statusFilters: qsa('[data-status-filter]'),
    typeFilter: qs('[data-type-filter]'),
    summary: qs('[data-leads-summary]'),
    list: qs('[data-leads-list]'),
    more: qs('[data-leads-more]'),
    template: qs('[data-lead-template]'),
    detailTemplate: qs('[data-detail-template]')
  };
  const state = { status: 'new', type: '', page: 1 };

  function renderDetails(container, lead) {
    container.replaceChildren(...leadDetails(lead).map(([label, value]) => {
      const row = cloneTemplate(el.detailTemplate);
      qs('[data-detail-label]', row).textContent = label;
      qs('[data-detail-value]', row).textContent = value;
      return row;
    }));
  }

  function bindStatus(select, lead) {
    select.value = lead.status;
    select.setAttribute('aria-label', 'Статус заявки №' + lead.id);
    if (session.isDemo()) {
      select.disabled = true;
      select.title = 'У демо-режимі зміни вимкнено';
      return;
    }
    select.addEventListener('change', async () => {
      const previous = lead.status;
      select.disabled = true;
      try {
        const updated = await call(adminSetLeadStatus, lead.id, select.value);
        lead.status = updated.status;
        load(); // заявка «переїхала» в іншу вкладку — оновлюємо лічильники й список
      } catch {
        select.value = previous;
      } finally {
        select.disabled = false;
      }
    });
  }

  function render(lead) {
    const card = cloneTemplate(el.template);
    qs('[data-lead-name]', card).textContent = lead.name;
    qs('[data-lead-type]', card).textContent = leadTypeLabel(lead);
    const time = qs('[data-lead-date]', card);
    time.dateTime = lead.createdAt;
    time.textContent = formatDateTime(lead.createdAt);
    qs('[data-lead-id]', card).textContent = lead.id;
    renderDetails(qs('[data-lead-details]', card), lead);

    const message = qs('[data-lead-message]', card);
    message.textContent = lead.message || '';
    message.hidden = !lead.message;

    bindStatus(qs('[data-lead-status]', card), lead);
    return card;
  }

  async function load({ append = false } = {}) {
    if (!append) state.page = 1;
    el.more.disabled = true;
    try {
      const data = await call(adminListLeads, { status: state.status, type: state.type, page: state.page });
      Object.entries(data.counts).forEach(([status, count]) => {
        qs('[data-count="' + status + '"]').textContent = count;
      });
      const cards = data.items.map(render);
      if (append) el.list.append(...cards);
      else el.list.replaceChildren(...cards);

      const shown = el.list.children.length;
      el.summary.textContent = leadsSummaryText(shown, data.total, state.status);
      el.more.hidden = shown >= data.total;
    } catch {
      /* помилку вже показала обгортка call */
    } finally {
      el.more.disabled = false;
    }
  }

  el.statusFilters.forEach((button) => button.addEventListener('click', () => {
    el.statusFilters.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    state.status = button.dataset.statusFilter;
    load();
  }));

  el.typeFilter.addEventListener('change', () => {
    state.type = el.typeFilter.value;
    load();
  });

  el.more.addEventListener('click', () => {
    state.page += 1;
    load({ append: true });
  });

  return { load };
}
