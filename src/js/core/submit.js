/* Спільна поведінка кнопки відправки для всіх форм, що ходять на сервер
   (контакти, вікно заявки, реєстрація на інтенсив, вхід в адмінку):
   - поки запит триває, кнопка вимкнена, має aria-busy і текст «Надсилаємо…»;
   - повторне натискання під час запиту ігнорується;
   - якщо сервер довго мовчить (безкоштовний Render засинає), через SLOW_AFTER_MS
     викликається onSlow — форма пояснює, чому чекати;
   - що б не сталося, таймер знімається, а кнопка повертається у звичайний стан.
   Раніше цей код був скопійований у кожну форму окремо. */

import { SLOW_AFTER_MS } from '../services/api.js';

export const SLOW_SERVER_MESSAGE = 'Сервер прокидається після перерви — це може зайняти до хвилини…';

/**
 * @param {object} options
 * @param {HTMLButtonElement} options.button — кнопка, яку блокуємо
 * @param {HTMLElement} [options.label] — де міняти текст (за замовчуванням сама кнопка)
 * @param {string} options.idleText — текст кнопки у звичайному стані
 * @param {string} [options.busyText] — текст під час запиту
 * @param {() => void} [options.onSlow] — що показати, якщо сервер відповідає довго
 */
export function createSubmitter({ button, label = button, idleText, busyText = 'Надсилаємо…', onSlow }) {
  let busy = false;

  function setBusy(value) {
    busy = value;
    button.disabled = value;
    label.textContent = value ? busyText : idleText;
    if (value) button.setAttribute('aria-busy', 'true');
    else button.removeAttribute('aria-busy');
  }

  return {
    get busy() {
      return busy;
    },

    /** Виконує запит task(); під час нього кнопка заблокована. Якщо запит уже йде — нічого не робить. */
    async run(task) {
      if (busy) return undefined;
      setBusy(true);
      const slowTimer = onSlow ? window.setTimeout(onSlow, SLOW_AFTER_MS) : 0;
      try {
        return await task();
      } finally {
        window.clearTimeout(slowTimer);
        setBusy(false);
      }
    }
  };
}
