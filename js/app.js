/**
 * LeadPredictor – UI wiring: reads the form, validates it, runs the formulas
 * from calculator.js and renders the cards, the chart and the sliders.
 */
(function () {
  'use strict';

  const Calc = window.LeadCalc;
  const I18N = window.LeadI18n;

  const CURRENCY_SYMBOLS = { USD: '$', EUR: '€', GBP: '£' };
  const MAX_AMOUNT = 1e12;
  const STAGES = ['prospects', 'leads', 'customers'];

  const $ = (id) => document.getElementById(id);
  const ui = {
    form: $('settings'),
    language: $('language'),
    languageFlag: $('language-flag'),
    currency: $('currency'),
    start: $('campaign-start'),
    end: $('campaign-end'),
    revenue: $('total-revenue'),
    aov: $('avg-order-value'),
    leadRate: $('lead-rate'),
    prospectRate: $('prospect-rate'),
    chart: $('funnel-chart'),
  };

  const chart = new window.FunnelChart(ui.chart);
  const state = { lang: I18N[ui.language.value] ? ui.language.value : 'en' };

  function dict() {
    return I18N[state.lang] || I18N.en;
  }

  // In-page calendars (js/datepicker.js) instead of the browser's date popup.
  const pickers = [ui.start, ui.end].map(
    (input) =>
      new window.DatePicker({
        input,
        button: $(`${input.id}-button`),
        getLocale: () => dict().locale,
        getTexts: () => dict().ui,
      })
  );

  function numberFormat(options) {
    return new Intl.NumberFormat(dict().locale, options);
  }

  /* ---------- formatting ---------- */

  function formatCount(value) {
    if (!Number.isFinite(value)) {
      return '∞';
    }
    if (value >= 1e9) {
      return numberFormat({ notation: 'compact', maximumFractionDigits: 2 }).format(value);
    }
    return numberFormat({ maximumFractionDigits: 0 }).format(value);
  }

  function formatShare(value) {
    return `${numberFormat({ maximumFractionDigits: 1 }).format(value)}%`;
  }

  function formatRate(value) {
    return `${numberFormat({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}%`;
  }

  function formatDisplayDate(iso) {
    const date = Calc.parseISODate(iso);
    if (!date) {
      return '';
    }
    const day = String(date.getDate()).padStart(2, '0');
    const year = String(date.getFullYear()).padStart(4, '0');
    return `${day}-${dict().monthsShort[date.getMonth()]}-${year}`;
  }

  /* ---------- reading + validation ---------- */

  function readAmount(input, allowZero) {
    if (input.value.trim() === '') {
      return { error: 'required' };
    }
    // Text field + own parser: accepts "10 000", "1234,5" (Bulgarian) and "1234.5".
    const value = Calc.parseAmount(input.value);
    if (!Number.isFinite(value)) {
      return { error: 'notNumber' };
    }
    if (allowZero ? value < 0 : value <= 0) {
      return { error: allowZero ? 'nonNegative' : 'positive' };
    }
    if (value > MAX_AMOUNT) {
      return { error: 'tooLarge' };
    }
    return { value };
  }

  function readDates() {
    const errors = {};
    const start = Calc.parseISODate(ui.start.value);
    const end = Calc.parseISODate(ui.end.value);
    if (!start) {
      errors.start = ui.start.validity.badInput ? 'invalidDate' : 'required';
    }
    if (!end) {
      errors.end = ui.end.validity.badInput ? 'invalidDate' : 'required';
    }
    let months = 0;
    if (start && end) {
      if (end < start) {
        errors.end = 'endBeforeStart';
      } else {
        months = Calc.countCampaignMonths(start, end);
        if (months > Calc.MAX_MONTHS) {
          errors.end = 'tooLong';
        }
      }
    }
    return { months, errors };
  }

  function readRate(input) {
    const value = Number(input.value);
    return Number.isFinite(value) && value > 0 ? Math.min(100, value) : Number(input.min) || 1;
  }

  function setFieldError(input, errorKey) {
    const message = errorKey ? dict().errors[errorKey] : '';
    const box = $(`${input.id}-error`);
    const invalid = errorKey ? 'true' : 'false';
    input.setAttribute('aria-invalid', invalid);
    const button = $(`${input.id}-button`);
    if (button) {
      button.setAttribute('aria-invalid', invalid);
    }
    input.closest('.field').classList.toggle('has-error', Boolean(errorKey));
    box.textContent = message;
    box.hidden = !errorKey;
  }

  /* ---------- rendering ---------- */

  function renderDateField(input) {
    const display = input.parentElement.querySelector('.date-display');
    const text = formatDisplayDate(input.value);
    display.textContent = text || dict().ui.datePlaceholder;
    display.classList.toggle('is-placeholder', !text);
  }

  function renderRate(input, value) {
    const min = Number(input.min);
    const max = Number(input.max);
    const text = formatRate(value);
    // The track shows 0 %..100 %, so both the fill and the thumb sit exactly at value %.
    const slider = input.closest('.slider');
    slider.style.setProperty('--start', `${(min / max) * 100}%`);
    slider.style.setProperty('--fill', `${Math.min(100, Math.max(0, (value / max) * 100))}%`);
    input.setAttribute('aria-valuetext', text);
    $(`${input.id}-value`).textContent = text;
  }

  function renderCards(totals) {
    const shares = totals ? Calc.funnelShares(totals) : null;
    STAGES.forEach((stage) => {
      const valueEl = $(`${stage}-value`);
      const shareEl = $(`${stage}-pct`);
      const fill = $(`${stage}-bar`);
      const bar = fill.parentElement;
      if (!totals) {
        valueEl.textContent = '—';
        valueEl.removeAttribute('title');
        shareEl.textContent = '—';
        fill.style.width = '0%';
        bar.setAttribute('aria-valuenow', '0');
        bar.setAttribute('aria-valuetext', '—');
        return;
      }
      valueEl.textContent = formatCount(totals[stage]);
      valueEl.title = numberFormat({ maximumFractionDigits: 0 }).format(totals[stage]);
      shareEl.textContent = formatShare(shares[stage]);
      fill.style.width = `${Math.min(100, shares[stage])}%`;
      bar.setAttribute('aria-valuenow', String(Math.round(shares[stage] * 10) / 10));
      bar.setAttribute('aria-valuetext', formatShare(shares[stage]));
    });
    fitCardTitles();
  }

  /** Long (Bulgarian) titles shrink a little instead of being cut off. */
  function fitCardTitles() {
    document.querySelectorAll('.card-title').forEach((title) => {
      title.style.fontSize = '';
      let size = parseFloat(getComputedStyle(title).fontSize);
      while (title.scrollWidth > title.clientWidth + 0.5 && size > 12) {
        size -= 0.5;
        title.style.fontSize = `${size}px`;
      }
    });
  }

  function chartTexts() {
    const d = dict();
    const integer = numberFormat({ maximumFractionDigits: 0 });
    return {
      axisTitle: d.ui.months,
      caption: d.ui.chartLabel,
      monthColumn: d.ui.month,
      series: { prospects: d.ui.prospects, leads: d.ui.leads, customers: d.ui.customers },
      tick: (value) => d.people(value, integer.format(value)),
      monthLabel: (month) => integer.format(month),
      monthTitle: (month) => d.monthTitle(integer.format(month)),
      formatNumber: (value) => integer.format(value),
    };
  }

  function renderCurrency() {
    const symbol = CURRENCY_SYMBOLS[ui.currency.value] || '$';
    document.querySelectorAll('[data-currency-symbol]').forEach((node) => {
      node.textContent = symbol;
    });
  }

  /** Recalculates everything from the current form values. */
  function update() {
    const d = dict();
    const revenue = readAmount(ui.revenue, true);
    const aov = readAmount(ui.aov, false);
    const dates = readDates();
    const leadRate = readRate(ui.leadRate);
    const prospectRate = readRate(ui.prospectRate);

    setFieldError(ui.revenue, revenue.error);
    setFieldError(ui.aov, aov.error);
    setFieldError(ui.start, dates.errors.start);
    setFieldError(ui.end, dates.errors.end);
    const endMin = Calc.parseISODate(ui.start.value) ? ui.start.value : '';
    if (ui.end.min !== endMin) {
      ui.end.min = endMin;
    }

    renderRate(ui.leadRate, leadRate);
    renderRate(ui.prospectRate, prospectRate);

    let totals = null;
    if (!revenue.error && !aov.error) {
      totals = Calc.calculateFunnel({
        revenue: revenue.value,
        avgOrderValue: aov.value,
        leadResponseRate: leadRate,
        prospectResponseRate: prospectRate,
      });
    }
    renderCards(totals);

    const chartReady = Boolean(totals) && dates.months > 0 && !dates.errors.start && !dates.errors.end;
    chart.setData(chartReady ? Calc.monthlyBreakdown(totals, dates.months) : [], chartTexts(), chartReady ? '' : d.ui.chartEmpty);
  }

  function applyLanguage() {
    const d = dict();
    document.documentElement.lang = d.code;
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const text = d.ui[node.dataset.i18n];
      if (text != null) {
        node.textContent = text;
      }
    });
    document.querySelectorAll('[data-i18n-label]').forEach((node) => {
      const text = d.ui[node.dataset.i18nLabel];
      if (text != null) {
        node.setAttribute('aria-label', text);
      }
    });
    ui.languageFlag.innerHTML = d.flag;
    Array.from(ui.currency.options).forEach((option) => {
      option.textContent = `${CURRENCY_SYMBOLS[option.value]} ${d.currencies[option.value]}`;
    });
    renderDateField(ui.start);
    renderDateField(ui.end);
    update();
  }

  /* ---------- events ---------- */

  ui.form.addEventListener('submit', (event) => event.preventDefault());

  ui.language.addEventListener('change', () => {
    state.lang = I18N[ui.language.value] ? ui.language.value : 'en';
    pickers.forEach((picker) => picker.close(false));
    applyLanguage();
  });

  ui.currency.addEventListener('change', renderCurrency);

  [ui.start, ui.end].forEach((input) => {
    const onDateChange = () => {
      renderDateField(input);
      update();
    };
    input.addEventListener('input', onDateChange);
    input.addEventListener('change', onDateChange);
  });

  [ui.revenue, ui.aov].forEach((input) => {
    input.addEventListener('input', update);
    // ↑ / ↓ change the amount by 1 (Shift: by 100), like a number field.
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
        return;
      }
      const current = Calc.parseAmount(input.value);
      if (Number.isNaN(current) && input.value.trim() !== '') {
        return;
      }
      event.preventDefault();
      const step = (event.shiftKey ? 100 : 1) * (event.key === 'ArrowUp' ? 1 : -1);
      const next = Math.min(MAX_AMOUNT, Math.max(0, (Number.isNaN(current) ? 0 : current) + step));
      input.value = String(Number(next.toFixed(2)));
      update();
    });
  });

  [ui.leadRate, ui.prospectRate].forEach((input) => input.addEventListener('input', update));

  window.addEventListener('resize', fitCardTitles);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fitCardTitles);
  }

  renderCurrency();
  applyLanguage();
})();
