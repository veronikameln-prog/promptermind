import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateTime, leadTypeLabel, planText, leadDetails, leadsSummaryText, seatsSummaryText, registrationMeta
} from '../src/js/components/admin/labels.js';

const NBSP = ' ';

test('formatDateTime показує київський час незалежно від поясу машини', () => {
  // 16:44 UTC = 18:44 у Києві взимку
  assert.match(formatDateTime('2026-11-30T16:44:00Z'), /30 листопада.*18:44/);
});

test('leadTypeLabel: заявка з калькулятора — «Оформлення курсу»', () => {
  assert.equal(leadTypeLabel({ type: 'trial', quote: { total: 1 } }), 'Оформлення курсу');
  assert.equal(leadTypeLabel({ type: 'question' }), 'Питання');
  assert.equal(leadTypeLabel({ type: 'unknown-type' }), 'unknown-type');
});

test('planText збирає модулі, доповнення, учнів і промокод', () => {
  const text = planText({
    modules: [{ title: 'Старт у ШІ' }, { title: 'Створення ботів' }],
    extras: [{ title: 'Менторство' }],
    students: 2,
    promo: { applied: true, code: 'DUO20' },
    total: 9749
  });
  assert.equal(text, `Старт у ШІ, Створення ботів + менторство, 2 учні, промокод DUO20 — 9${NBSP}749${NBSP}₴`);
});

test('planText без доповнень і для одного учня — коротко', () => {
  const text = planText({ modules: [{ title: 'Старт у ШІ' }], extras: [], students: 1, promo: null, total: 4000 });
  assert.equal(text, `Старт у ШІ — 4${NBSP}000${NBSP}₴`);
});

test('leadDetails пропускає порожні поля та показує модуль або план', () => {
  const rows = leadDetails({ email: 'a@b.c', phone: null, contact: '', topic: 'price', who: 'parent', age: 14, module: 'bots' });
  assert.deepEqual(rows, [
    ['Email:', 'a@b.c'], ['Тема:', 'Вартість'], ['Заповнює:', 'Батьки'], ['Вік:', 14], ['Модуль:', 'Створення ботів']
  ]);
});

test('підсумки списків', () => {
  assert.equal(leadsSummaryText(20, 35, 'new'), 'Показано 20 з 35 нових');
  assert.equal(leadsSummaryText(0, 0, 'done'), 'Заявок немає.');
  assert.equal(seatsSummaryText({ capacity: 30, seatsLeft: 27 }, 3), 'Зареєстровано 3 з 30 · вільно 27');
});

test('registrationMeta не падає на невідомому значенні who', () => {
  assert.match(registrationMeta({ contact: '@nick', who: 'student', createdAt: '2026-11-30T16:44:00Z' }), /^@nick · заповнює: учень · /);
  assert.match(registrationMeta({ contact: '@nick', who: 'teacher', createdAt: '2026-11-30T16:44:00Z' }), /заповнює: teacher/);
});
