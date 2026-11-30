/* Точні переходи за якорями (#faq, #contact…).
   Проблема: секції нижче першого екрана мають content-visibility:auto з орієнтовною висотою 1000px
   (utilities/performance.css). Браузер стрибає на «орієнтовну» позицію, потім секції вище
   отримують справжню висоту — і ціль їде на сотні пікселів. Тому перед прокруткою вмикаємо
   html.cv-off (усі секції з реальною висотою) і прокручуємо самі. Відступ під шапку — scroll-padding-top. */

import { prefersReducedMotion } from '../core/env.js';

const root = document.documentElement;

function targetOf(hash) {
  if (!hash || hash === '#') return null;
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null; // некоректне кодування в адресі
  }
}

/** Позиція з розмітки, без transform: блоки з data-reveal="zoom" ще зменшені, і scrollIntoView недолітав би */
function layoutTop(el) {
  let top = 0;
  for (let node = el; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}

function scrollToTarget(target, behavior) {
  root.classList.add('cv-off');
  const headerOffset = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0; // scroll-pt-* на <html>
  window.scrollTo({ top: Math.max(0, layoutTop(target) - headerOffset), behavior });
}

/** Відкрили сторінку одразу з якорем: прокручуємо ще раз, коли довантажаться шрифти й картинки */
function fixInitialHash() {
  const target = targetOf(window.location.hash);
  if (!target) return;
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  scrollToTarget(target, 'instant');

  let userScrolled = false;
  const stop = () => { userScrolled = true; };
  ['wheel', 'touchstart', 'keydown'].forEach((type) => window.addEventListener(type, stop, { once: true, passive: true }));

  const loaded = document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));
  Promise.all([loaded, document.fonts ? document.fonts.ready : null]).then(() => {
    if (!userScrolled) scrollToTarget(target, 'instant');
  });
}

/** Кліки по посиланнях на цю ж сторінку (меню, кнопки «Записатися» тощо) */
function handleClicks() {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // [data-lead] відкриває вікно заявки (components/lead-modal.js); #contact у них — запасний шлях без JS
    const link = event.target.closest('a[href*="#"]:not([data-lead])');
    if (!link || link.origin !== window.location.origin || link.pathname !== window.location.pathname) return;
    const target = targetOf(link.hash);
    if (!target) return;
    event.preventDefault();
    scrollToTarget(target, prefersReducedMotion() ? 'instant' : 'smooth');
    // Як і при звичайному переході: наступний Tab продовжує з цілі, читач екрана її озвучує
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    if (window.location.hash !== link.hash) window.history.pushState(null, '', link.hash);
  });

  // Кнопки «Назад/Вперед» між якорями
  window.addEventListener('popstate', () => {
    const target = targetOf(window.location.hash);
    if (target) scrollToTarget(target, 'instant');
  });
}

export function initAnchorScroll() {
  fixInitialHash();
  handleClicks();
}
