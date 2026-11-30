/* Форматування сум і слів, зворотний відлік, підсумки плану, погода */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatUAH, plural, formatWeeks, pad2, formatTemp } from '../src/js/utils/format.js';
import { timeLeft, eventPhase, kyivDay } from '../src/js/domain/countdown.js';
import { orderSummaryRows, promoStatus, courseSummary } from '../src/js/domain/plan-summary.js';
import { calculatePlan } from '../src/js/domain/pricing.js';
import { MODULES } from '../src/js/domain/catalog.js';
import { describeWmo, describeMet } from '../src/js/domain/weather.js';

describe('format', () => {
  it('formatUAH: знак ₴ не відривається від суми (нерозривний пробіл)', () => {
    assert.equal(formatUAH(1490).replace(/\s/g, ' '), '1 490 ₴');
    assert.ok(!formatUAH(1490).endsWith(' ₴'), 'перед ₴ має бути нерозривний пробіл, а не звичайний');
  });

  it('plural: 1 урок, 2 уроки, 5 уроків, 11 уроків, 21 урок, 22 уроки', () => {
    const f = (n) => plural(n, 'урок', 'уроки', 'уроків');
    assert.deepEqual([1, 2, 5, 11, 12, 14, 21, 22, 25, 111].map(f),
      ['урок', 'уроки', 'уроків', 'уроків', 'уроків', 'уроків', 'урок', 'уроки', 'уроків', 'уроків']);
    assert.equal(formatWeeks(18), '18 тижнів');
  });

  it('pad2 і formatTemp', () => {
    assert.equal(pad2(7), '07');
    assert.equal(formatTemp(-5.6), '-6°');
  });
});

describe('countdown', () => {
  const start = Date.parse('2027-03-21T08:00:00Z');
  const end = Date.parse('2027-03-21T15:00:00Z');

  it('timeLeft розкладає мілісекунди на дні/години/хвилини/секунди', () => {
    const t = timeLeft(start, start - ((2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000));
    assert.deepEqual(t, { days: 2, hours: 3, minutes: 4, seconds: 5, done: false });
    assert.equal(timeLeft(start, start + 1).done, true);
  });

  it('eventPhase', () => {
    assert.equal(eventPhase(start, end, start - 1), 'upcoming');
    assert.equal(eventPhase(start, end, start), 'live');
    assert.equal(eventPhase(start, end, end), 'past');
  });

  it('kyivDay враховує київський час, а не UTC', () => {
    assert.equal(kyivDay(Date.parse('2027-03-20T22:30:00Z')), '2027-03-21');
  });
});

describe('plan-summary', () => {
  const state = (o = {}) => ({ modules: ['start', 'bots'], lessonsPerWeek: { raw: '3', badInput: false }, students: { raw: '1', badInput: false }, extras: {}, promoCode: '', ...o });

  it('orderSummaryRows: порожньо для неповного плану, інакше рядки з сумою в кінці', () => {
    assert.deepEqual(orderSummaryRows(calculatePlan(state({ modules: [] }))), []);
    const rows = orderSummaryRows(calculatePlan(state({ promoCode: 'START10' })));
    assert.equal(rows.at(-1)[0], 'До сплати');
    assert.ok(rows.some(([label]) => label === 'Промокод'));
  });

  it('promoStatus: успіх або пояснення', () => {
    assert.equal(promoStatus(calculatePlan(state({ promoCode: 'DUO20' }))).type, 'success');
    assert.equal(promoStatus(calculatePlan(state({ modules: ['start'], promoCode: 'DUO20' }))).type, 'error');
    assert.equal(promoStatus(calculatePlan(state())), null);
  });

  it('courseSummary без готового плану показує ціну модулів', () => {
    const s = courseSummary([MODULES.start], { valid: false });
    assert.equal(s.total.replace(/\s/g, ' '), '1 490 ₴');
    assert.match(s.announce, /Обрано 1 модуль/);
  });
});

describe('weather', () => {
  it('коди WMO і MET Norway', () => {
    assert.equal(describeWmo(0), 'Ясно');
    assert.equal(describeWmo(2), 'Мінлива хмарність');
    assert.equal(describeWmo(95), 'Гроза');
    assert.equal(describeMet('lightrain_day'), 'Дощ');
    assert.equal(describeMet('partlycloudy_night'), 'Мінлива хмарність');
  });
});
