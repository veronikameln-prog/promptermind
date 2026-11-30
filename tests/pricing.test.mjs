/* Розрахунок плану: тривалість, сума, знижка за кількох учнів, промокоди й захист від сміття у полях */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePlan, parseCount, stepCount, promoDiscount } from '../src/js/domain/pricing.js';
import { LIMITS, PROMO_CODES } from '../src/js/domain/catalog.js';

const plan = (overrides = {}) => calculatePlan({
  modules: ['start'],
  lessonsPerWeek: { raw: '3', badInput: false },
  students: { raw: '1', badInput: false },
  extras: {},
  promoCode: '',
  ...overrides
});

describe('calculatePlan', () => {
  it('один модуль за замовчуванням: 12 уроків по 3 на тиждень = 4 тижні, 1 490 ₴', () => {
    const p = plan();
    assert.equal(p.valid, true);
    assert.equal(p.weeks, 4);
    assert.equal(p.total, 1490);
  });

  it('тижні округлюються вгору', () => {
    assert.equal(plan({ lessonsPerWeek: { raw: '5', badInput: false } }).weeks, 3); // 12 / 5 = 2.4
  });

  it('3 модулі, 2 учні, DUO20: 13 540 − 10 % − 20 % = 9 749 ₴', () => {
    const p = plan({ modules: ['start', 'bots', 'prompting'], students: { raw: '2', badInput: false }, promoCode: 'DUO20' });
    assert.equal(p.subtotal, 13540);
    assert.equal(p.discount, 1354);
    assert.equal(p.promo.amount, 2437);
    assert.equal(p.total, 9749);
    assert.equal(p.weeks, 18);
  });

  it('опції множаться на кількість учнів', () => {
    const p = plan({ students: { raw: '3', badInput: false }, extras: { mentor: true, certificate: true } });
    assert.equal(p.optionsPrice, 800);
    assert.equal(p.subtotal, (1490 + 800) * 3);
  });

  it('DUO20 з одним модулем не діє й пояснює чому', () => {
    const p = plan({ promoCode: 'DUO20' });
    assert.equal(p.promo.amount, 0);
    assert.match(p.promo.reason, /від 2 модулів/);
    assert.equal(p.total, 1490);
  });

  it('MINUS500 діє лише від 2 000 ₴', () => {
    assert.equal(plan({ promoCode: 'MINUS500' }).promo.amount, 0);
    assert.equal(plan({ modules: ['start', 'bots'], promoCode: 'MINUS500' }).total, 1490 + 2290 - 500);
  });

  it('невідомий модуль ігнорується, без модулів — помилка', () => {
    assert.equal(plan({ modules: ['start', 'hack'] }).modules.length, 1);
    const empty = plan({ modules: [] });
    assert.equal(empty.valid, false);
    assert.match(empty.errors.general, /хоча б один модуль/);
  });

  it('сміття в лічильниках дає помилку, а не NaN', () => {
    for (const raw of ['', '0', '8', '-1', '2.5', '1e1', 'abc', '9999999999999999']) {
      const p = plan({ lessonsPerWeek: { raw, badInput: raw === 'abc' } });
      assert.equal(p.valid, false, raw);
      assert.ok(p.errors.lessonsPerWeek, raw);
    }
  });
});

describe('лічильники', () => {
  it('parseCount приймає лише цілі в межах', () => {
    assert.deepEqual(parseCount({ raw: ' 4 ', badInput: false }, LIMITS.lessonsPerWeek), { ok: true, value: 4 });
    assert.equal(parseCount({ raw: '6', badInput: false }, LIMITS.students).ok, false);
  });

  it('stepCount: ±1 з обмеженням діапазоном, порожнє → мінімум', () => {
    assert.equal(stepCount('3', 1, LIMITS.lessonsPerWeek), 4);
    assert.equal(stepCount('7', 1, LIMITS.lessonsPerWeek), 7);
    assert.equal(stepCount('1', -1, LIMITS.lessonsPerWeek), 1);
    assert.equal(stepCount('', 1, LIMITS.lessonsPerWeek), 1);
    assert.equal(stepCount('99', -1, LIMITS.lessonsPerWeek), 7);
  });
});

describe('promoDiscount', () => {
  it('фіксована знижка не робить суму відʼємною', () => {
    assert.equal(promoDiscount({ type: 'fixed', value: 500 }, 300, 1).amount, 300);
  });
  it('відсоток округлюється до гривні', () => {
    assert.equal(promoDiscount(PROMO_CODES.START10, 1495, 1).amount, 150);
  });
});
