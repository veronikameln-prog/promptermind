/* Підписи й форматування для адмінки — чисті функції без DOM (тестуються в tests/admin-labels.test.mjs) */

import { formatUAH, plural } from '../../utils/format.js';

/** Значення з API (нижній регістр) → українські підписи */
export const LABELS = Object.freeze({
  type: { question: 'Питання', trial: 'Пробний урок' },
  topic: { trial: 'Пробний урок', module: 'Вибір модуля', price: 'Вартість', other: 'Інше' },
  who: { student: 'Учень', parent: 'Батьки' },
  module: { unknown: 'Ще не знає', start: 'Старт у ШІ', bots: 'Створення ботів', prompting: 'Просунутий промптинг' },
  status: { new: 'нових', in_progress: 'в роботі', done: 'готових', '': 'усього' }
});

const dateTime = new Intl.DateTimeFormat('uk-UA', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv'
});

/** ISO-дата з сервера → «30 листопада о 18:44» (за київським часом) */
export const formatDateTime = (iso) => dateTime.format(new Date(iso));

/** Тип заявки для бейджа: заявка з планом калькулятора — «Оформлення курсу» */
export const leadTypeLabel = (lead) => (lead.quote ? 'Оформлення курсу' : LABELS.type[lead.type] || lead.type);

/** Короткий опис плану з калькулятора (план уже перерахований сервером) */
export function planText(quote) {
  const modules = quote.modules.map((m) => m.title).join(', ');
  const extras = quote.extras.length ? ' + ' + quote.extras.map((x) => x.title.toLowerCase()).join(', ') : '';
  const students = quote.students > 1 ? ', ' + quote.students + ' ' + plural(quote.students, 'учень', 'учні', 'учнів') : '';
  const promo = quote.promo && quote.promo.applied ? ', промокод ' + quote.promo.code : '';
  return modules + extras + students + promo + ' — ' + formatUAH(quote.total);
}

/** Рядки «назва: значення» для картки заявки; порожні значення пропускаємо */
export function leadDetails(lead) {
  const rows = [
    ['Email:', lead.email],
    ['Телефон:', lead.phone],
    ['Контакт:', lead.contact],
    ['Тема:', LABELS.topic[lead.topic]],
    ['Заповнює:', LABELS.who[lead.who]],
    ['Вік:', lead.age],
    lead.quote ? ['План:', planText(lead.quote)] : ['Модуль:', LABELS.module[lead.module]]
  ];
  return rows.filter(([, value]) => value !== null && value !== undefined && value !== '');
}

/** «Показано 20 з 35 нових» */
export const leadsSummaryText = (shown, total, status) =>
  total ? 'Показано ' + shown + ' з ' + total + ' ' + LABELS.status[status] : 'Заявок немає.';

/** «Зареєстровано 3 з 30 · вільно 27» */
export const seatsSummaryText = (event, count) =>
  'Зареєстровано ' + count + ' з ' + event.capacity + ' · вільно ' + event.seatsLeft;

/** «@nick · заповнює: учень · 30 листопада о 18:44» */
export const registrationMeta = (reg) =>
  reg.contact + ' · заповнює: ' + (LABELS.who[reg.who] || reg.who).toLowerCase() + ' · ' + formatDateTime(reg.createdAt);
