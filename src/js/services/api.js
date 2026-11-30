/* Клієнт бекенду PrompterMind (github.com/veronikameln-prog/promptermind-api).
   Сервіс лише ходить у мережу: повертає відповідь або кидає ApiError з людським повідомленням.
   Що показати користувачу — вирішує компонент.

   Безкоштовний сервер на Render засинає без запитів і прокидається до ~50 с,
   тому таймаут великий, а компонент може показати підказку «сервер прокидається». */

const API_BASE = 'https://promptermind-api.onrender.com/api';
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

/** GET, якщо body не передано; інакше POST із JSON */
async function request(path, body) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(API_BASE + path, body === undefined
      ? { signal: controller.signal }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal });
  } catch (error) {
    throw controller.signal.aborted
      ? new ApiError('Сервер не відповів вчасно. Спробуй ще раз за хвилину.', { code: 'TIMEOUT' })
      : new ApiError('Немає зв\'язку із сервером. Перевір інтернет і спробуй ще раз.');
  } finally {
    window.clearTimeout(timer);
  }

  const data = await response.json().catch(() => null);
  if (response.ok) return data;

  const error = data && data.error;
  throw new ApiError(
    (error && error.message) || 'Сервер відповів помилкою ' + response.status + '. Спробуй ще раз.',
    { status: response.status, code: (error && error.code) || 'HTTP_' + response.status, fields: (error && error.fields) || {} }
  );
}

/** Заявка з форми «Контакти» (type: 'question') або з вікна заявки (type: 'trial') */
export function sendLead(lead) {
  return request('/leads', lead);
}

/** Подія з кількістю вільних місць: { title, startsAt, capacity, seatsLeft, registrationOpen, … } */
export function getEvent(slug) {
  return request('/events/' + encodeURIComponent(slug));
}

/** Реєстрація на подію → { status: 'registered', seatsLeft } */
export function registerForEvent(slug, registration) {
  return request('/events/' + encodeURIComponent(slug) + '/registrations', registration);
}
