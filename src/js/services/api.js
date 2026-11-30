/* Клієнт бекенду PrompterMind (github.com/veronikameln-prog/promptermind-api).
   Сервіс лише ходить у мережу: повертає відповідь або кидає ApiError з людським повідомленням.
   Що показати користувачу — вирішує компонент.

   Безкоштовний сервер на Render засинає без запитів і прокидається до ~50 с,
   тому таймаут великий, а компонент може показати підказку «сервер прокидається».

   Локально (localhost) сайт ходить у локальний сервер (npm run dev у promptermind-api),
   щоб тестові заявки не потрапляли в справжню базу й у Telegram. */

const IS_LOCAL = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const API_BASE = IS_LOCAL ? 'http://localhost:3000/api' : 'https://promptermind-api.onrender.com/api';
const TIMEOUT_MS = 70000;
export const SLOW_AFTER_MS = 6000; // після цього варто пояснити, чому довго

export class ApiError extends Error {
  /** code — код помилки сервера (VALIDATION_ERROR, RATE_LIMITED…) або NETWORK / TIMEOUT; fields — помилки полів */
  constructor(message, { status = 0, code = 'NETWORK', fields = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

/** Запит до API. method за замовчуванням — POST, якщо є body, інакше GET; token — для адмінки */
async function request(path, { method, body, token } = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  let response;
  try {
    response = await fetch(API_BASE + path, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });
  } catch (error) {
    throw controller.signal.aborted
      ? new ApiError('Сервер не відповів вчасно. Спробуй ще раз за хвилину.', { code: 'TIMEOUT' })
      : new ApiError('Немає зв\'язку із сервером. Перевір інтернет і спробуй ще раз.');
  } finally {
    window.clearTimeout(timer);
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (response.ok) return data;

  const error = data && data.error;
  throw new ApiError(
    (error && error.message) || 'Сервер відповів помилкою ' + response.status + '. Спробуй ще раз.',
    { status: response.status, code: (error && error.code) || 'HTTP_' + response.status, fields: (error && error.fields) || {} }
  );
}

/** Легкий запит, щоб розбудити сплячий сервер (див. components/server-warmup.js) */
export function wakeServer() {
  return request('/health');
}

/** Заявка з форми «Контакти» (type: 'question') або з вікна заявки (type: 'trial') */
export function sendLead(lead) {
  return request('/leads', { body: lead });
}

/** Подія з кількістю вільних місць: { title, startsAt, capacity, seatsLeft, registrationOpen, … } */
export function getEvent(slug) {
  return request('/events/' + encodeURIComponent(slug));
}

/** Реєстрація на подію → { status: 'registered', seatsLeft } */
export function registerForEvent(slug, registration) {
  return request('/events/' + encodeURIComponent(slug) + '/registrations', { body: registration });
}

/* ---------- Адмінка (потрібен токен з adminLogin) ---------- */

/** → { token, expiresAt } */
export function adminLogin(password) {
  return request('/admin/login', { body: { password } });
}

/** Демо-вхід без пароля: лише перегляд, персональні дані знеособлює сервер → { token, expiresAt, role: 'demo' } */
export function adminDemoLogin() {
  return request('/admin/demo-login', { body: {} });
}

/** filters: { status?, type?, page? } → { items, total, page, pageSize, counts } */
export function adminListLeads(token, filters = {}) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== undefined && value !== ''));
  const search = query.toString();
  return request('/admin/leads' + (search ? '?' + search : ''), { token });
}

export function adminSetLeadStatus(token, id, status) {
  return request('/admin/leads/' + id, { method: 'PATCH', body: { status }, token });
}

/** → { event: { title, capacity, seatsLeft, … }, items } */
export function adminListRegistrations(token, slug) {
  return request('/admin/events/' + encodeURIComponent(slug) + '/registrations', { token });
}

export function adminDeleteRegistration(token, id) {
  return request('/admin/registrations/' + id, { method: 'DELETE', token });
}
