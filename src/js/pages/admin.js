/* Точка входу адмінки (admin.html): лише збирає частини докупи.
   - components/admin/session.js — токен і роль (sessionStorage, зникає з вкладкою);
   - components/admin/login.js — вхід за паролем або демо-вхід (лише перегляд);
   - components/admin/leads-view.js — заявки з фільтрами й статусами;
   - components/admin/registrations-view.js — реєстрації на інтенсив.
   Строк дії токена контролює сервер: на 401 повертаємо на екран входу. */

import { qs, qsa } from '../core/dom.js';
import { initServerWarmup } from '../components/server-warmup.js';
import { session } from '../components/admin/session.js';
import { createLogin } from '../components/admin/login.js';
import { createLeadsView } from '../components/admin/leads-view.js';
import { createRegistrationsView } from '../components/admin/registrations-view.js';

const el = {
  dashboard: qs('[data-dashboard]'),
  demoBanner: qs('[data-demo-banner]'),
  logout: qs('[data-logout]'),
  error: qs('[data-error]'),
  tabs: qsa('[data-view-tab]'),
  views: qsa('[data-view]')
};

function showError(message) {
  el.error.textContent = message;
  el.error.hidden = !message;
}

/** Усі запити панелі йдуть через цю обгортку: підставляє токен, прострочений токен → екран входу */
async function call(fn, ...args) {
  try {
    showError('');
    return await fn(session.token(), ...args);
  } catch (error) {
    if (error.status === 401) showLogin('Сесія завершилась — увійди ще раз.');
    else showError(error.message);
    throw error;
  }
}

const login = createLogin({ session, onEnter: showDashboard });
const leads = createLeadsView({ call, session });
const registrations = createRegistrationsView({ call, session });

function showLogin(message = '') {
  el.dashboard.hidden = true;
  el.logout.hidden = true;
  login.show(message);
}

function showDashboard() {
  login.hide();
  el.demoBanner.hidden = !session.isDemo();
  el.dashboard.hidden = false;
  el.logout.hidden = false;
  leads.load();
}

el.logout.addEventListener('click', () => showLogin());

el.tabs.forEach((tab) => tab.addEventListener('click', () => {
  el.tabs.forEach((t) => (t === tab ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')));
  el.views.forEach((view) => (view.hidden = view.dataset.view !== tab.dataset.viewTab));
  if (tab.dataset.viewTab === 'registrations') registrations.load();
  else leads.load();
}));

/* ---------- Старт ---------- */

initServerWarmup(); // поки вводиш пароль, сервер прокидається
// admin.html?demo — пряме посилання на демо (для README і резюме)
const wantsDemo = new URLSearchParams(window.location.search).has('demo');
if (session.token() && (!wantsDemo || session.isDemo())) showDashboard();
else if (wantsDemo) {
  showLogin();
  login.enterDemo();
} else showLogin();
