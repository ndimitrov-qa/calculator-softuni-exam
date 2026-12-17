// Unit tests for the LeadPredictor formulas. Run with:  npm test   (Node 18+, no dependencies)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Calc = require('../js/calculator.js');

const funnel = (revenue, avgOrderValue, leadResponseRate, prospectResponseRate) =>
  Calc.calculateFunnel({ revenue, avgOrderValue, leadResponseRate, prospectResponseRate });

test('screenshot values: 10000 / 1000 at 40 % and 20 % -> 10 customers, 25 leads, 125 prospects', () => {
  assert.deepEqual(funnel(10000, 1000, 40, 20), { customers: 10, leads: 25, prospects: 125 });
});

test('shares are relative to prospects: 100 % / 20 % / 8 %', () => {
  assert.deepEqual(Calc.funnelShares({ prospects: 125, leads: 25, customers: 10 }), {
    prospects: 100,
    leads: 20,
    customers: 8,
  });
});

test('Formula 01: a started customer counts as a whole one (10000 / 3000 -> 4)', () => {
  assert.equal(funnel(10000, 3000, 40, 20).customers, 4);
});

test('Formulas 02 and 03 round every stage up to whole people', () => {
  // 10 customers, 30 %: 33.33 -> 34 leads; 7 %: 485.71 -> 486 prospects
  assert.deepEqual(funnel(1000, 100, 30, 7), { customers: 10, leads: 34, prospects: 486 });
});

test('100 % response rates keep the numbers equal', () => {
  assert.deepEqual(funnel(5000, 500, 100, 100), { customers: 10, leads: 10, prospects: 10 });
});

test('zero revenue gives an empty funnel and 0 % shares', () => {
  const totals = funnel(0, 1000, 40, 20);
  assert.deepEqual(totals, { customers: 0, leads: 0, prospects: 0 });
  assert.deepEqual(Calc.funnelShares(totals), { prospects: 0, leads: 0, customers: 0 });
});

test('ceilWhole ignores floating point noise but still rounds real fractions up', () => {
  assert.equal(Calc.ceilWhole(25.000000000000004), 25);
  assert.equal(Calc.ceilWhole(0.1 + 0.2 + 2.7), 3);
  assert.equal(Calc.ceilWhole(10.2), 11);
  assert.equal(Calc.ceilWhole(10.000001), 11);
  assert.equal(Object.is(Calc.ceilWhole(0), 0), true);
});

test('invalid input is rejected with a RangeError', () => {
  assert.throws(() => funnel(-1, 1000, 40, 20), RangeError);
  assert.throws(() => funnel(Number.NaN, 1000, 40, 20), RangeError);
  assert.throws(() => funnel(10000, 0, 40, 20), RangeError);
  assert.throws(() => funnel(10000, -5, 40, 20), RangeError);
  assert.throws(() => funnel(10000, 1000, 0, 20), RangeError);
  assert.throws(() => funnel(10000, 1000, 40, 101), RangeError);
  assert.throws(() => funnel(10000, 1000, 40, Infinity), RangeError);
});

test('parseISODate accepts real dates only', () => {
  const d = Calc.parseISODate('2026-05-08');
  assert.equal(d.getFullYear(), 2026);
  assert.equal(d.getMonth(), 4);
  assert.equal(d.getDate(), 8);
  assert.equal(Calc.parseISODate('2026-02-30'), null);
  assert.equal(Calc.parseISODate('2026-13-01'), null);
  assert.equal(Calc.parseISODate(''), null);
  assert.equal(Calc.parseISODate('08-05-2026'), null);
});

test('campaign months: 08 May 2026 -> 04 Nov 2026 is 6 months (as in the screenshot)', () => {
  const months = Calc.countCampaignMonths(Calc.parseISODate('2026-05-08'), Calc.parseISODate('2026-11-04'));
  assert.equal(months, 6);
});

test('campaign months: started months count, end before start is invalid', () => {
  const m = (a, b) => Calc.countCampaignMonths(Calc.parseISODate(a), Calc.parseISODate(b));
  assert.equal(m('2026-05-08', '2026-05-08'), 1); // same day
  assert.equal(m('2026-05-08', '2026-06-08'), 1); // exactly one month
  assert.equal(m('2026-05-08', '2026-06-09'), 2); // one month and a day
  assert.equal(m('2026-01-31', '2026-02-28'), 1);
  assert.equal(m('2026-12-20', '2027-01-05'), 1); // across the new year
  assert.equal(m('2026-05-08', '2036-05-08'), 120);
  assert.equal(m('2026-05-08', '2026-05-07'), 0); // end before start
});

test('monthly breakdown is cumulative and matches the screenshot tooltip (month 3: 63 / 13 / 5)', () => {
  const rows = Calc.monthlyBreakdown({ prospects: 125, leads: 25, customers: 10 }, 6);
  assert.equal(rows.length, 6);
  assert.deepEqual(rows[2], { month: 3, prospects: 63, leads: 13, customers: 5 });
  assert.deepEqual(rows[0], { month: 1, prospects: 21, leads: 4, customers: 2 });
  assert.deepEqual(rows[5], { month: 6, prospects: 125, leads: 25, customers: 10 });
});

test('parseAmount reads plain, English and Bulgarian number formats', () => {
  const cases = {
    '10000': 10000, ' 25000 ': 25000, '10 000': 10000, '1 000 000': 1000000,
    '1234.5': 1234.5, '1234,5': 1234.5, '0,125': 0.125, '.5': 0.5, '12.': 12,
    '1,234.50': 1234.5, '1.234,50': 1234.5, '1,000,000': 1000000, '1.000.000': 1000000,
    '10.000': 10000, '1,500': 1500, '-5': -5, '0': 0,
  };
  for (const [text, expected] of Object.entries(cases)) {
    assert.equal(Calc.parseAmount(text), expected, JSON.stringify(text));
  }
});

test('parseAmount rejects text that is not a number', () => {
  for (const text of ['', '   ', 'abc', '12a', '1e5', '--5', '5-', '1,2.3,4', ',', '.', null, undefined]) {
    assert.ok(Number.isNaN(Calc.parseAmount(text)), JSON.stringify(text));
  }
});

test('typed amounts other than the defaults give the expected funnel', () => {
  assert.deepEqual(funnel(Calc.parseAmount('25000'), Calc.parseAmount('1000'), 40, 20), { customers: 25, leads: 63, prospects: 315 });
  assert.deepEqual(funnel(Calc.parseAmount('25 000'), Calc.parseAmount('250'), 40, 20), { customers: 100, leads: 250, prospects: 1250 });
  assert.deepEqual(funnel(Calc.parseAmount('5000,50'), Calc.parseAmount('99,99'), 40, 20), { customers: 51, leads: 128, prospects: 640 });
});
