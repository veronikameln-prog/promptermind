/* Помилки коротких форм (вікно заявки, реєстрація на інтенсив): усі неправильні поля
   підсвічуються одразу (aria-invalid), а тексти помилок стоять у спільному рядку з role="alert",
   кожен з нового рядка. Коли людина виправляє поле, зникає лише його помилка — решта лишається. */

/**
 * @param {HTMLElement} output — елемент для тексту помилок (role="alert")
 * @param {Record<string, HTMLInputElement>} fields — поля за ключами, як у відповіді валідації
 */
export function createFieldErrors(output, fields) {
  let current = {};

  function render() {
    output.replaceChildren(...Object.values(current).map((message) => {
      const line = document.createElement('span');
      line.className = 'block';
      line.textContent = message; // textContent — текст із сервера ніколи не стає HTML
      return line;
    }));
  }

  function clear(key) {
    if (!(key in current)) return;
    delete current[key];
    fields[key]?.removeAttribute('aria-invalid');
    render();
  }

  Object.entries(fields).forEach(([key, field]) => {
    field.addEventListener(field.type === 'checkbox' ? 'change' : 'input', () => clear(key));
  });

  return {
    /** Показати помилки полів { name: '…', contact: '…' }; фокус — на перше неправильне поле */
    show(errors) {
      this.reset();
      current = { ...errors };
      Object.keys(current).forEach((key) => fields[key]?.setAttribute('aria-invalid', 'true'));
      render();
      const first = Object.keys(current).find((key) => fields[key]);
      if (first) fields[first].focus();
    },

    /** Помилка з API: помилки полів цієї форми — біля полів; інші (вік, план…) чи збій — загальним текстом */
    fromServer(error) {
      const fromApi = error.fields || {};
      const own = Object.fromEntries(Object.keys(fields).filter((key) => fromApi[key]).map((key) => [key, fromApi[key]]));
      if (Object.keys(own).length) return this.show(own);
      const first = Object.values(fromApi)[0];
      this.message(first ? 'Не вдалося надіслати: ' + first : error.message);
    },

    /** Загальне повідомлення, не прив'язане до поля (збій мережі, «сервер прокидається») */
    message(text) {
      this.reset();
      output.textContent = text;
    },

    reset() {
      current = {};
      Object.values(fields).forEach((field) => field.removeAttribute('aria-invalid'));
      output.textContent = '';
    }
  };
}
