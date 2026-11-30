/* Таймер зворотного відліку:
   <div data-countdown="2027-03-21T10:00:00+02:00" data-countdown-end="2027-03-21T17:00:00+02:00">
   з полями data-countdown-days/hours/minutes/seconds і підписом data-countdown-label.
   Коли подія почалась або минула, цифри ховаються, а підпис каже, що відбувається,
   а кнопки реєстрації (data-reg-cta) стають неактивними з написом «Реєстрацію закрито». */

import { qs, qsa, setLinkDisabled } from '../core/dom.js';
import { pad2 } from '../utils/format.js';
import { timeLeft, eventPhase } from '../domain/countdown.js';

const PHASE_TEXT = {
  live: 'Інтенсив уже триває!',
  past: 'Інтенсив відбувся. Анонс наступного — незабаром'
};

/** Подія почалась — реєструватися вже не можна: кнопки неактивні, без переходу до форми */
function closeRegistrationButtons() {
  qsa('[data-reg-cta]').forEach((link) => {
    if (link.getAttribute('aria-disabled') === 'true') return;
    (qs('[data-reg-cta-label]', link) || link).textContent = 'Реєстрацію закрито';
    setLinkDisabled(link, true);
    link.removeAttribute('href');
  });
}

export function initCountdown() {
  const box = qs('[data-countdown]');
  if (!box) return;

  const start = new Date(box.dataset.countdown).getTime();
  const end = box.dataset.countdownEnd ? new Date(box.dataset.countdownEnd).getTime() : start;
  const label = qs('[data-countdown-label]', box);
  const list = qs('[data-countdown-days]', box)?.closest('ul');
  const parts = {
    days: qs('[data-countdown-days]', box),
    hours: qs('[data-countdown-hours]', box),
    minutes: qs('[data-countdown-minutes]', box),
    seconds: qs('[data-countdown-seconds]', box)
  };
  let timer = 0;

  function tick() {
    const phase = eventPhase(start, end);
    if (phase !== 'upcoming') {
      if (label) label.textContent = PHASE_TEXT[phase];
      closeRegistrationButtons();
      // display задаємо явно: клас .grid у Tailwind перебиває атрибут hidden
      if (list) list.style.display = 'none';
      box.dataset.phase = phase;
      // поки інтенсив триває, раз на хвилину перевіряємо, чи він уже завершився
      clearInterval(timer);
      if (phase === 'live') timer = setInterval(tick, 60000);
      return;
    }
    const left = timeLeft(start);
    Object.keys(parts).forEach((key) => {
      parts[key].textContent = pad2(left[key]);
    });
  }

  tick();
  if (eventPhase(start, end) === 'upcoming') timer = setInterval(tick, 1000);
}
