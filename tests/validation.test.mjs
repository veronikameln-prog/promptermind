/* Правила валідації форм: ті самі, що перевіряє сервер (src/domain/validation.ts у promptermind-api) */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rules, normalizePhone, autoFixPhone, normalizeSpaces, checkShortForm } from '../src/js/domain/validation.js';

const ok = (rule, value) => assert.equal(rules[rule](value), '', `${rule}(${JSON.stringify(value)}) має бути валідним`);
const bad = (rule, value) => assert.notEqual(rules[rule](value), '', `${rule}(${JSON.stringify(value)}) має бути помилкою`);

describe('rules', () => {
  it('імʼя', () => {
    ['Ірина', 'Анна-Марія', "Мар'яна", 'Ґеорґій', 'John Smith', '  Олег  '].forEach((v) => ok('name', v));
    ['', 'А', 'A1', 'Ірина!', 'Ірина--Марія', 'x'.repeat(51)].forEach((v) => bad('name', v));
  });

  it('email', () => {
    ['name@example.com', 'a.b+c@mail.co.uk'].forEach((v) => ok('email', v));
    ['', 'test@mail', 'name.example.com', 'імя@mail.com', 'a b@mail.com', 'a..b@mail.com'].forEach((v) => bad('email', v));
  });

  it('телефон: строго +380 і 9 цифр', () => {
    ok('phone', '+380501234567');
    ['', '0501234567', '+38050123456', '+3805012345678', '+380 50 123 45 67', '+380abc'].forEach((v) => bad('phone', v));
  });

  it('повідомлення 10–1000 символів', () => {
    ok('message', 'Коли пробний урок?');
    bad('message', 'Привіт');
    bad('message', 'x'.repeat(1001));
  });

  it('контакт: @нікнейм або телефон (з автовиправленням)', () => {
    ['@maksym', '@user_2024', '+380501234567', '050 123 45 67', '380501234567'].forEach((v) => ok('contact', v));
    ['', '@abc', 'maksym', '12345'].forEach((v) => bad('contact', v));
  });

  it('згоди', () => {
    ok('agreement', true);
    bad('agreement', false);
    ok('consent', true);
    bad('consent', false);
  });
});

describe('checkShortForm (вікно заявки й реєстрація)', () => {
  it('повертає першу помилку в порядку полів', () => {
    assert.equal(checkShortForm({ name: '', contact: '', consent: false }).field, 'name');
    assert.equal(checkShortForm({ name: 'Олег', contact: 'abc', consent: false }).field, 'contact');
    assert.equal(checkShortForm({ name: 'Олег', contact: '@olegko', consent: false }).field, 'consent');
  });

  it('повертає всі помилки одразу, щоб підсвітити кожне неправильне поле', () => {
    assert.deepEqual(Object.keys(checkShortForm({ name: '', contact: '', consent: false }).errors), ['name', 'contact', 'consent']);
    assert.deepEqual(checkShortForm({ name: 'Олег', contact: 'abc', consent: false }).errors, {
      contact: 'Телефон у форматі +380XXXXXXXXX або нікнейм @nickname.',
      consent: checkShortForm({ name: 'Олег', contact: '@olegko', consent: false }).message
    });
    assert.equal(checkShortForm({ name: 'Олег', contact: '@olegko', consent: true }).errors, undefined);
  });

  it('валідна форма: телефон приведено до +380, нікнейм — як є', () => {
    assert.deepEqual(checkShortForm({ name: 'Олег', contact: ' 050 123 45 67 ', consent: true }), { contact: '+380501234567' });
    assert.deepEqual(checkShortForm({ name: 'Олег', contact: '@olegko ', consent: true }), { contact: '@olegko' });
  });
});

describe('нормалізація', () => {
  it('normalizeSpaces', () => assert.equal(normalizeSpaces('  Ірина   Марія '), 'Ірина Марія'));

  it('normalizePhone', () => {
    assert.equal(normalizePhone('050-123-45-67'), '+380501234567');
    assert.equal(normalizePhone('(380) 50 123 4567'), '+380501234567');
    assert.equal(normalizePhone('+1 555'), '+1555');
  });

  it('autoFixPhone виправляє лише те, що можна виправити безпечно', () => {
    assert.equal(autoFixPhone('0501234567'), '+380501234567');
    assert.equal(autoFixPhone('+380501234567'), null); // уже правильний
    assert.equal(autoFixPhone('12345'), null);
  });
});
