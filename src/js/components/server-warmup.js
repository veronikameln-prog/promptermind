/* «Будильник» для бекенду.
   Безкоштовний сервер на Render засинає після ~15 хв без запитів, і перший запит чекає до ~50 с.
   Тому щойно сторінка завантажилася, тихо надсилаємо GET /api/health: поки людина читає сайт
   і заповнює форму, сервер (і база Neon за ним) встигає прокинутися — заявка йде одразу.

   - не заважає завантаженню: запит іде, коли браузер вільний (requestIdleCallback);
   - не смикає сервер на кожному переході: пам'ятаємо час останнього «будильника» в sessionStorage;
   - помилки ігноруємо: якщо сервер недоступний, форма сама покаже зрозуміле повідомлення. */

import { wakeServer } from '../services/api.js';

const KEY = 'pm-api-woken-at';
const FRESH_MS = 5 * 60 * 1000; // сервер точно ще не заснув

function recentlyWoken() {
  try { return Date.now() - Number(window.sessionStorage.getItem(KEY) || 0) < FRESH_MS; } catch { return false; }
}

function remember() {
  try { window.sessionStorage.setItem(KEY, String(Date.now())); } catch { /* приватний режим — не страшно */ }
}

export function initServerWarmup() {
  if (recentlyWoken()) return;
  const ping = () => wakeServer().then(remember, () => { /* тихо: це лише підготовка */ });
  if ('requestIdleCallback' in window) window.requestIdleCallback(ping, { timeout: 3000 });
  else window.setTimeout(ping, 1500);
}
