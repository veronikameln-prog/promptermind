/* Адмінка (admin.html): вхід за паролем, заявки з фільтрами й зміною статусу, реєстрації на інтенсив.
   Токен зберігаємо в sessionStorage — він зникає, щойно закриєш вкладку. Строк дії (8 год) контролює сервер:
   на 401 повертаємо на екран входу. Дані користувачів підставляємо лише через textContent. */

import { qs, qsa, cloneTemplate } from '../core/dom.js';
import { formatUAH, plural } from '../utils/format.js';
import {
  adminLogin, adminDemoLogin, adminListLeads, adminSetLeadStatus, adminListRegistrations, adminDeleteRegistration, SLOW_AFTER_MS
} from '../services/api.js';
import { initServerWarmup } from '../components/server-warmup.js';

const TOKEN_KEY = 'pm-admin-token';
const ROLE_KEY = 'pm-admin-role';

const LABELS = {
  type: { question: 'Питання', trial: 'Пробний урок' },
  topic: { trial: 'Пробний урок', module: 'Вибір модуля', price: 'Вартість', other: 'Інше' },
  who: { student: 'Учень', parent: 'Батьки' },
  module: { unknown: 'Ще не знає', start: 'Старт у ШІ', bots: 'Створення ботів', prompting: 'Просунутий промптинг' },
  status: { new: 'нових', in_progress: 'в роботі', done: 'готових', '': 'усього' }
};

const dateTime = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/* ---------- Токен (sessionStorage може бути недоступним — тоді живемо в пам'яті) ---------- */
let memoryToken = null;
let memoryRole = null;
const storage = {
  get() {
    try { return window.sessionStorage.getItem(TOKEN_KEY); } catch { return memoryToken; }
  },
  /** 'admin' | 'demo' — лише для інтерфейсу; що дозволено, вирішує сервер за підписаним токеном */
  role() {
    try { return window.sessionStorage.getItem(ROLE_KEY) || 'admin'; } catch { return memoryRole || 'admin'; }
  },
  set(token, role = 'admin') {
    memoryToken = token;
    memoryRole = role;
    try {
      window.sessionStorage.setItem(TOKEN_KEY, token);
      window.sessionStorage.setItem(ROLE_KEY, role);
    } catch { /* приватний режим */ }
  },
  clear() {
    memoryToken = null;
    memoryRole = null;
    try {
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.sessionStorage.removeItem(ROLE_KEY);
    } catch { /* приватний режим */ }
  }
};

const isDemo = () => storage.role() === 'demo';

const el = {
  login: qs('[data-login]'),
  loginForm: qs('[data-login-form]'),
  loginError: qs('[data-login-error]'),
  loginSubmit: qs('[data-login-submit]'),
  password: qs('#admin-password'),
  demoLogin: qs('[data-demo-login]'),
  demoBanner: qs('[data-demo-banner]'),
  dashboard: qs('[data-dashboard]'),
  logout: qs('[data-logout]'),
  error: qs('[data-error]'),
  tabs: qsa('[data-view-tab]'),
  views: qsa('[data-view]'),
  statusFilters: qsa('[data-status-filter]'),
  typeFilter: qs('[data-type-filter]'),
  leadsSummary: qs('[data-leads-summary]'),
  leadsList: qs('[data-leads-list]'),
  leadsMore: qs('[data-leads-more]'),
  leadTemplate: qs('[data-lead-template]'),
  detailTemplate: qs('[data-detail-template]'),
  regView: qs('[data-view="registrations"]'),
  regTitle: qs('[data-reg-title]'),
  regSeats: qs('[data-reg-seats]'),
  regList: qs('[data-reg-list]'),
  regTemplate: qs('[data-reg-template]')
};

const state = { status: 'new', type: '', page: 1 };

/* ---------- Екрани ---------- */

function showLogin(message = '') {
  storage.clear();
  el.dashboard.hidden = true;
  el.logout.hidden = true;
  el.login.hidden = false;
  el.loginError.textContent = message;
  el.password.focus();
}

function showDashboard() {
  el.demoBanner.hidden = !isDemo();
  el.login.hidden = true;
  el.dashboard.hidden = false;
  el.logout.hidden = false;
  loadLeads();
}

function showError(message) {
  el.error.textContent = message;
  el.error.hidden = !message;
}

/** Усі запити адмінки йдуть через цю обгортку: прострочений токен → екран входу */
async function call(fn, ...args) {
  try {
    showError('');
    return await fn(storage.get(), ...args);
  } catch (error) {
    if (error.status === 401) showLogin('Сесія завершилась — увійди ще раз.');
    else showError(error.message);
    throw error;
  }
}

/* ---------- Вхід / вихід ---------- */

el.loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!el.password.value) {
    el.loginError.textContent = 'Введи пароль.';
    el.password.setAttribute('aria-invalid', 'true');
    return;
  }
  el.loginSubmit.disabled = true;
  el.loginSubmit.textContent = 'Входимо…';
  const slowTimer = window.setTimeout(() => {
    el.loginError.textContent = 'Сервер прокидається після перерви — це може зайняти до хвилини…';
  }, SLOW_AFTER_MS);
  try {
    const { token } = await adminLogin(el.password.value);
    storage.set(token);
    el.loginForm.reset();
    el.loginError.textContent = '';
    el.password.removeAttribute('aria-invalid');
    showDashboard();
  } catch (error) {
    el.loginError.textContent = error.message;
    el.password.setAttribute('aria-invalid', 'true');
    el.password.select();
  } finally {
    window.clearTimeout(slowTimer);
    el.loginSubmit.disabled = false;
    el.loginSubmit.textContent = 'Увійти';
  }
});

/** Демо-вхід: сервер видає токен «лише перегляд» на 1 годину */
async function enterDemo() {
  el.demoLogin.disabled = true;
  el.demoLogin.textContent = 'Відкриваємо демо…';
  el.loginError.textContent = '';
  const slowTimer = window.setTimeout(() => {
    el.loginError.textContent = 'Сервер прокидається після перерви — це може зайняти до хвилини…';
  }, SLOW_AFTER_MS);
  try {
    const { token } = await adminDemoLogin();
    storage.set(token, 'demo');
    el.loginError.textContent = '';
    showDashboard();
  } catch (error) {
    el.loginError.textContent = error.message;
  } finally {
    window.clearTimeout(slowTimer);
    el.demoLogin.disabled = false;
    el.demoLogin.textContent = 'Переглянути в демо-режимі';
  }
}

el.demoLogin.addEventListener('click', enterDemo);

el.password.addEventListener('input', () => el.password.removeAttribute('aria-invalid'));
el.logout.addEventListener('click', () => showLogin());

/* ---------- Розділи ---------- */

el.tabs.forEach((tab) => tab.addEventListener('click', () => {
  el.tabs.forEach((t) => (t === tab ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')));
  el.views.forEach((view) => (view.hidden = view.dataset.view !== tab.dataset.viewTab));
  if (tab.dataset.viewTab === 'registrations') loadRegistrations();
  else loadLeads();
}));

/* ---------- Заявки ---------- */

function addDetail(list, label, value) {
  if (value === null || value === undefined || value === '') return;
  const row = cloneTemplate(el.detailTemplate);
  qs('[data-detail-label]', row).textContent = label;
  qs('[data-detail-value]', row).textContent = value;
  list.append(row);
}

/** Короткий опис плану з калькулятора (план уже перерахований сервером) */
function planText(quote) {
  const modules = quote.modules.map((m) => m.title).join(', ');
  const extras = quote.extras.length ? ' + ' + quote.extras.map((x) => x.title.toLowerCase()).join(', ') : '';
  const students = quote.students > 1 ? ', ' + quote.students + ' ' + plural(quote.students, 'учень', 'учні', 'учнів') : '';
  const promo = quote.promo && quote.promo.applied ? ', промокод ' + quote.promo.code : '';
  return modules + extras + students + promo + ' — ' + formatUAH(quote.total);
}

function renderLead(lead) {
  const card = cloneTemplate(el.leadTemplate);
  qs('[data-lead-name]', card).textContent = lead.name;
  qs('[data-lead-type]', card).textContent = lead.quote ? 'Оформлення курсу' : LABELS.type[lead.type];
  const time = qs('[data-lead-date]', card);
  time.dateTime = lead.createdAt;
  time.textContent = dateTime.format(new Date(lead.createdAt));
  qs('[data-lead-id]', card).textContent = lead.id;

  const details = qs('[data-lead-details]', card);
  addDetail(details, 'Email:', lead.email);
  addDetail(details, 'Телефон:', lead.phone);
  addDetail(details, 'Контакт:', lead.contact);
  addDetail(details, 'Тема:', LABELS.topic[lead.topic]);
  addDetail(details, 'Заповнює:', LABELS.who[lead.who]);
  addDetail(details, 'Вік:', lead.age);
  if (!lead.quote) addDetail(details, 'Модуль:', LABELS.module[lead.module]);
  if (lead.quote) addDetail(details, 'План:', planText(lead.quote));

  const message = qs('[data-lead-message]', card);
  message.textContent = lead.message || '';
  message.hidden = !lead.message;

  const select = qs('[data-lead-status]', card);
  select.value = lead.status;
  select.setAttribute('aria-label', 'Статус заявки №' + lead.id);
  if (isDemo()) {
    select.disabled = true;
    select.title = 'У демо-режимі зміни вимкнено';
  }
  select.addEventListener('change', async () => {
    const previous = lead.status;
    select.disabled = true;
    try {
      const updated = await call(adminSetLeadStatus, lead.id, select.value);
      lead.status = updated.status;
      // Заявка «переїхала» в іншу вкладку — оновлюємо лічильники й список
      loadLeads();
    } catch {
      select.value = previous;
    } finally {
      select.disabled = false;
    }
  });
  return card;
}

async function loadLeads({ append = false } = {}) {
  if (!append) state.page = 1;
  el.leadsMore.disabled = true;
  try {
    const data = await call(adminListLeads, { status: state.status, type: state.type, page: state.page });
    Object.entries(data.counts).forEach(([status, count]) => {
      qs('[data-count="' + status + '"]').textContent = count;
    });
    const items = data.items.map(renderLead);
    if (append) el.leadsList.append(...items);
    else el.leadsList.replaceChildren(...items);

    const shown = el.leadsList.children.length;
    el.leadsSummary.textContent = data.total
      ? 'Показано ' + shown + ' з ' + data.total + ' ' + LABELS.status[state.status]
      : 'Заявок немає.';
    el.leadsMore.hidden = shown >= data.total;
  } catch {
    /* помилку вже показано */
  } finally {
    el.leadsMore.disabled = false;
  }
}

el.statusFilters.forEach((button) => button.addEventListener('click', () => {
  el.statusFilters.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  state.status = button.dataset.statusFilter;
  loadLeads();
}));

el.typeFilter.addEventListener('change', () => {
  state.type = el.typeFilter.value;
  loadLeads();
});

el.leadsMore.addEventListener('click', () => {
  state.page += 1;
  loadLeads({ append: true });
});

/* ---------- Реєстрації ---------- */

function renderRegistration(reg) {
  const item = cloneTemplate(el.regTemplate);
  qs('[data-reg-name]', item).textContent = reg.name + ', ' + reg.age + ' р.';
  qs('[data-reg-meta]', item).textContent = reg.contact + ' · заповнює: ' + LABELS.who[reg.who].toLowerCase() + ' · ' + dateTime.format(new Date(reg.createdAt));
  const button = qs('[data-reg-delete]', item);
  if (isDemo()) {
    button.remove(); // у демо видаляти не можна (сервер усе одно відповість 403)
    return item;
  }
  button.setAttribute('aria-label', 'Видалити реєстрацію: ' + reg.name);
  button.addEventListener('click', async () => {
    if (!window.confirm('Видалити реєстрацію «' + reg.name + ' (' + reg.contact + ')»? Місце звільниться.')) return;
    button.disabled = true;
    try {
      await call(adminDeleteRegistration, reg.id);
      loadRegistrations();
    } catch {
      button.disabled = false;
    }
  });
  return item;
}

async function loadRegistrations() {
  try {
    const { event, items } = await call(adminListRegistrations, el.regView.dataset.event);
    el.regTitle.textContent = event.title;
    el.regSeats.textContent = 'Зареєстровано ' + items.length + ' з ' + event.capacity + ' · вільно ' + event.seatsLeft;
    el.regList.replaceChildren(...items.map(renderRegistration));
    if (!items.length) {
      const empty = document.createElement('li');
      empty.className = 'rounded-2xl bg-white p-4 text-sm text-gray-600 shadow-soft';
      empty.textContent = 'Реєстрацій поки немає.';
      el.regList.append(empty);
    }
  } catch {
    /* помилку вже показано */
  }
}

/* ---------- Старт ---------- */

initServerWarmup(); // поки вводиш пароль, сервер прокидається
// admin.html?demo — пряме посилання на демо (для README і резюме)
const wantsDemo = new URLSearchParams(window.location.search).has('demo');
if (storage.get() && (!wantsDemo || isDemo())) showDashboard();
else if (wantsDemo) {
  showLogin();
  enterDemo();
} else showLogin();
