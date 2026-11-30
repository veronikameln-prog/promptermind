/* Екран входу в адмінку: пароль або демо-вхід (лише перегляд).
   Після успіху зберігає токен і роль у сесії та викликає onEnter. */

import { qs } from '../../core/dom.js';
import { createSubmitter, SLOW_SERVER_MESSAGE } from '../../core/submit.js';
import { adminLogin, adminDemoLogin } from '../../services/api.js';

/**
 * @param {object} deps
 * @param {typeof import('./session.js').session} deps.session
 * @param {() => void} deps.onEnter — показати панель
 */
export function createLogin({ session, onEnter }) {
  const el = {
    screen: qs('[data-login]'),
    form: qs('[data-login-form]'),
    error: qs('[data-login-error]'),
    submit: qs('[data-login-submit]'),
    password: qs('#admin-password'),
    demo: qs('[data-demo-login]')
  };
  const showSlow = () => { el.error.textContent = SLOW_SERVER_MESSAGE; };

  const passwordSubmitter = createSubmitter({ button: el.submit, idleText: 'Увійти', busyText: 'Входимо…', onSlow: showSlow });
  const demoSubmitter = createSubmitter({ button: el.demo, idleText: 'Переглянути в демо-режимі', busyText: 'Відкриваємо демо…', onSlow: showSlow });

  function show(message = '') {
    session.clear();
    el.screen.hidden = false;
    el.error.textContent = message;
    el.password.focus();
  }

  function hide() {
    el.screen.hidden = true;
  }

  el.form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!el.password.value) {
      el.error.textContent = 'Введи пароль.';
      el.password.setAttribute('aria-invalid', 'true');
      return;
    }
    el.error.textContent = '';
    passwordSubmitter.run(async () => {
      try {
        const { token } = await adminLogin(el.password.value);
        session.save(token, 'admin');
        el.form.reset();
        el.error.textContent = '';
        el.password.removeAttribute('aria-invalid');
        onEnter();
      } catch (error) {
        el.error.textContent = error.message;
        el.password.setAttribute('aria-invalid', 'true');
        el.password.select();
      }
    });
  });

  /** Демо-вхід: сервер видає токен «лише перегляд» на 1 годину */
  function enterDemo() {
    el.error.textContent = '';
    return demoSubmitter.run(async () => {
      try {
        const { token } = await adminDemoLogin();
        session.save(token, 'demo');
        el.error.textContent = '';
        onEnter();
      } catch (error) {
        el.error.textContent = error.message;
      }
    });
  }

  el.demo.addEventListener('click', enterDemo);
  el.password.addEventListener('input', () => el.password.removeAttribute('aria-invalid'));

  return { show, hide, enterDemo };
}
