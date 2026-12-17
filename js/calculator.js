/**
 * LeadPredictor – calculation logic.
 *
 * Pure functions only (no DOM access), so the same file runs in the browser
 * (as window.LeadCalc) and in Node for the unit tests (npm test).
 *
 *   Formula 01  customers = total revenue / average order value
 *   Formula 02  leads     = customers * 100 / lead response rate (%)
 *   Formula 03  prospects = leads * 100 / prospect response rate (%)
 *
 * People cannot be fractional, so every stage is rounded UP to the next whole
 * person: to reach the revenue target you need 11 customers, not 10.2.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.LeadCalc = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** Longest campaign (in months) the monthly chart supports. */
  const MAX_MONTHS = 120;

  /**
   * Rounds up to a whole number but ignores floating point noise,
   * e.g. a result of 25.000000000000004 stays 25 instead of becoming 26.
   */
  function ceilWhole(value) {
    const cleaned = Number(value.toPrecision(12));
    return Math.max(0, Math.ceil(cleaned));
  }

  function isPositiveNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) && value > 0;
  }

  function isRate(value) {
    return isPositiveNumber(value) && value <= 100;
  }

  /**
   * Formulas 01–03.
   * @param {object} input
   * @param {number} input.revenue               total revenue, >= 0
   * @param {number} input.avgOrderValue         average order value, > 0
   * @param {number} input.leadResponseRate      percent, (0, 100]
   * @param {number} input.prospectResponseRate  percent, (0, 100]
   * @returns {{customers: number, leads: number, prospects: number}}
   */
  function calculateFunnel(input) {
    const { revenue, avgOrderValue, leadResponseRate, prospectResponseRate } = input;

    if (!(typeof revenue === 'number' && Number.isFinite(revenue) && revenue >= 0)) {
      throw new RangeError('revenue must be a number >= 0');
    }
    if (!isPositiveNumber(avgOrderValue)) {
      throw new RangeError('avgOrderValue must be a number > 0');
    }
    if (!isRate(leadResponseRate)) {
      throw new RangeError('leadResponseRate must be a percent in (0, 100]');
    }
    if (!isRate(prospectResponseRate)) {
      throw new RangeError('prospectResponseRate must be a percent in (0, 100]');
    }

    const customers = ceilWhole(revenue / avgOrderValue); // Formula 01
    const leads = ceilWhole((customers * 100) / leadResponseRate); // Formula 02
    const prospects = ceilWhole((leads * 100) / prospectResponseRate); // Formula 03

    return { customers, leads, prospects };
  }

  /** Share of every stage relative to the prospects (prospects = 100 %). */
  function funnelShares(totals) {
    const { prospects, leads, customers } = totals;
    if (!(prospects > 0)) {
      return { prospects: 0, leads: 0, customers: 0 };
    }
    return {
      prospects: 100,
      leads: (leads / prospects) * 100,
      customers: (customers / prospects) * 100,
    };
  }

  /**
   * Reads an amount the way people type it, in English or Bulgarian:
   *   "10000", "10 000", "1,234.50", "1.234,50", "1234,5", "1234.5", "-5"
   * - spaces (also non-breaking) are thousands separators;
   * - when both "," and "." appear, the last one is the decimal mark;
   * - a single "," or "." is the decimal mark (Bulgarian "12,5" = 12.5),
   *   unless it repeats ("1,000,000" / "1.000.000") or is followed by exactly
   *   three digits ("10.000" / "1,500"): those are thousands.
   * Returns NaN for anything that is not a plain number (letters, "1e5", "").
   */
  function parseAmount(text) {
    let s = String(text == null ? '' : text).replace(/[\s  ]/g, '');
    if (!/^-?[\d.,]+$/.test(s)) {
      return NaN;
    }
    const sign = s.startsWith('-') ? -1 : 1;
    s = s.replace('-', '');
    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');
    if (lastComma >= 0 && lastDot >= 0) {
      const decimal = lastComma > lastDot ? ',' : '.';
      const thousands = decimal === ',' ? '.' : ',';
      s = s.split(thousands).join('').replace(decimal, '.');
    } else if (lastComma >= 0 || lastDot >= 0) {
      const mark = lastComma >= 0 ? ',' : '.';
      const parts = s.split(mark);
      // "10.000" / "1,500": one mark + exactly three digits after a 1–3 digit
      // group reads as a thousands separator (money rarely has 3 decimals).
      const thousandsGroup = parts.length === 2 && /^[1-9]\d{0,2}$/.test(parts[0]) && /^\d{3}$/.test(parts[1]);
      s = parts.length > 2 || thousandsGroup ? parts.join('') : s.replace(mark, '.');
    }
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) {
      return NaN;
    }
    return sign * Number(s);
  }

  /** "2026-05-08" -> local Date at midnight, or null for anything that is not a real calendar date. */
  function parseISODate(text) {
    const match = /^(\d{4,6})-(\d{2})-(\d{2})$/.exec(String(text == null ? '' : text));
    if (!match) {
      return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(2000, month, day);
    date.setFullYear(year);
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
      return null;
    }
    return date;
  }

  /**
   * Number of calendar months the campaign spans. A started month counts as a
   * whole month, so 08 May 2026 -> 04 Nov 2026 is 6 months.
   * Returns 0 when the end is before the start (invalid range).
   */
  function countCampaignMonths(start, end) {
    const valid = (d) => d instanceof Date && !Number.isNaN(d.getTime());
    if (!valid(start) || !valid(end) || end < start) {
      return 0;
    }
    let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    if (end.getDate() > start.getDate()) {
      months += 1;
    }
    return Math.max(1, months);
  }

  /**
   * Cumulative plan per month, spread evenly over the campaign:
   * month m needs round(total * m / months) people.
   */
  function monthlyBreakdown(totals, months) {
    const rows = [];
    for (let month = 1; month <= months; month += 1) {
      rows.push({
        month,
        prospects: Math.round((totals.prospects * month) / months),
        leads: Math.round((totals.leads * month) / months),
        customers: Math.round((totals.customers * month) / months),
      });
    }
    return rows;
  }

  return {
    MAX_MONTHS,
    ceilWhole,
    calculateFunnel,
    funnelShares,
    parseAmount,
    parseISODate,
    countCampaignMonths,
    monthlyBreakdown,
  };
});
