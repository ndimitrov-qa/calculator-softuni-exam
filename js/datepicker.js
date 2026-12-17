/**
 * LeadPredictor – a small calendar popup drawn inside the page.
 *
 * Why not the browser's own date picker: embedded previews (VS Code's Simple
 * Browser / Live Preview and other webviews) close that native popup as soon as
 * it opens, so a date could not be picked there. This calendar is plain HTML,
 * so it behaves the same in every browser and preview.
 *
 * The hidden <input type="date"> stays the single source of the value (ISO
 * yyyy-mm-dd); picking a day writes it and fires `input` + `change`, so the
 * rest of the app does not need to know about the popup.
 */
(function () {
  'use strict';

  let openPicker = null;

  function pad(value, length) {
    return String(value).padStart(length, '0');
  }

  function toISO(date) {
    return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
  }

  function makeDate(year, month, day) {
    const date = new Date(2000, 0, 1);
    date.setFullYear(year, month, day);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function parseISO(text) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || '');
    if (!match) {
      return null;
    }
    const date = makeDate(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return toISO(date) === text ? date : null;
  }

  function addDays(date, days) {
    return makeDate(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  /** Same day of the month, clamped to the target month's length (31 Jan + 1 month = 28/29 Feb). */
  function addMonths(date, months) {
    const first = makeDate(date.getFullYear(), date.getMonth() + months, 1);
    const lastDay = makeDate(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return makeDate(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), lastDay));
  }

  function sameDay(a, b) {
    return Boolean(a && b) && a.getTime() === b.getTime();
  }

  function el(tag, className, attrs) {
    const node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }

  const ARROW_PREV_YEAR = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8.5 4 4.5 8l4 4M12 4 8 8l4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ARROW_PREV = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M10 4 6 8l4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ARROW_NEXT = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m6 4 4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ARROW_NEXT_YEAR = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m7.5 4 4 4-4 4M4 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  class DatePicker {
    /**
     * @param {object} options
     * @param {HTMLInputElement} options.input   hidden <input type="date"> holding the value
     * @param {HTMLButtonElement} options.button the visible field that opens the calendar
     * @param {() => string} options.getLocale   e.g. 'en-US' / 'bg-BG'
     * @param {() => object} options.getTexts    labels: chooseDate, prevMonth, nextMonth, prevYear, nextYear, today
     */
    constructor({ input, button, getLocale, getTexts }) {
      this.input = input;
      this.button = button;
      this.getLocale = getLocale;
      this.getTexts = getTexts;
      this.focusDate = null;
      this.build();

      this.button.addEventListener('click', () => (this.isOpen() ? this.close(true) : this.open()));
      this.button.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          this.open();
        }
      });
      this.onDocumentPointer = (event) => {
        if (!this.popup.contains(event.target) && !this.button.contains(event.target)) {
          this.close(false);
        }
      };
    }

    build() {
      const id = `${this.input.id}-calendar`;
      this.popup = el('div', 'calendar', { id, role: 'dialog', 'data-testid': id });
      this.popup.hidden = true;

      const head = el('div', 'calendar-head');
      this.prevYear = el('button', 'calendar-nav', { type: 'button', 'data-step': '-12' });
      this.prevMonth = el('button', 'calendar-nav', { type: 'button', 'data-step': '-1' });
      this.title = el('div', 'calendar-title', { 'aria-live': 'polite', id: `${id}-title` });
      this.nextMonth = el('button', 'calendar-nav', { type: 'button', 'data-step': '1' });
      this.nextYear = el('button', 'calendar-nav', { type: 'button', 'data-step': '12' });
      this.prevYear.innerHTML = ARROW_PREV_YEAR;
      this.prevMonth.innerHTML = ARROW_PREV;
      this.nextMonth.innerHTML = ARROW_NEXT;
      this.nextYear.innerHTML = ARROW_NEXT_YEAR;
      head.append(this.prevYear, this.prevMonth, this.title, this.nextMonth, this.nextYear);
      head.addEventListener('click', (event) => {
        const nav = event.target.closest('.calendar-nav');
        if (nav) {
          this.moveFocus(addMonths(this.focusDate, Number(nav.dataset.step)), false);
        }
      });

      this.grid = el('table', 'calendar-grid', { role: 'grid', 'aria-labelledby': `${id}-title` });
      this.weekdays = el('tr');
      const thead = el('thead');
      thead.append(this.weekdays);
      this.body = el('tbody');
      this.grid.append(thead, this.body);
      this.grid.addEventListener('click', (event) => {
        const day = event.target.closest('.calendar-day');
        if (day && !day.disabled) {
          this.select(parseISO(day.dataset.date));
        }
      });
      this.grid.addEventListener('keydown', (event) => this.onGridKey(event));

      const foot = el('div', 'calendar-foot');
      this.todayButton = el('button', 'calendar-today', { type: 'button', 'data-testid': `${id}-today` });
      this.todayButton.addEventListener('click', () => {
        const today = makeDate(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
        if (this.allowed(today)) {
          this.select(today);
        } else {
          this.moveFocus(today, true);
        }
      });
      foot.append(this.todayButton);

      this.popup.append(head, this.grid, foot);
      this.popup.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          this.close(true);
        }
      });
      this.popup.addEventListener('focusout', (event) => {
        const next = event.relatedTarget;
        if (next && !this.popup.contains(next) && next !== this.button) {
          this.close(false);
        }
      });

      this.button.setAttribute('aria-haspopup', 'dialog');
      this.button.setAttribute('aria-expanded', 'false');
      this.button.setAttribute('aria-controls', id);
      this.button.parentElement.append(this.popup);
    }

    isOpen() {
      return !this.popup.hidden;
    }

    min() {
      return parseISO(this.input.min);
    }

    max() {
      return parseISO(this.input.max);
    }

    allowed(date) {
      const min = this.min();
      const max = this.max();
      return !(min && date < min) && !(max && date > max);
    }

    clamp(date) {
      const min = this.min();
      const max = this.max();
      if (min && date < min) {
        return min;
      }
      if (max && date > max) {
        return max;
      }
      return date;
    }

    open() {
      if (openPicker && openPicker !== this) {
        openPicker.close(false);
      }
      const now = new Date();
      const start = parseISO(this.input.value) || makeDate(now.getFullYear(), now.getMonth(), now.getDate());
      this.focusDate = this.clamp(start);
      this.popup.hidden = false;
      this.button.setAttribute('aria-expanded', 'true');
      this.render(true);
      this.place();
      openPicker = this;
      document.addEventListener('pointerdown', this.onDocumentPointer, true);
    }

    close(returnFocus) {
      if (!this.isOpen()) {
        return;
      }
      this.popup.hidden = true;
      this.button.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', this.onDocumentPointer, true);
      if (openPicker === this) {
        openPicker = null;
      }
      if (returnFocus) {
        this.button.focus();
      }
    }

    /** Opens below the field, or above it when there is no room below. */
    place() {
      this.popup.classList.remove('calendar--up');
      const field = this.button.getBoundingClientRect();
      const height = this.popup.offsetHeight;
      const below = window.innerHeight - field.bottom;
      if (below < height + 8 && field.top > below) {
        this.popup.classList.add('calendar--up');
      }
    }

    select(date) {
      if (!date || !this.allowed(date)) {
        return;
      }
      this.input.value = toISO(date);
      this.input.dispatchEvent(new Event('input', { bubbles: true }));
      this.input.dispatchEvent(new Event('change', { bubbles: true }));
      this.close(true);
    }

    moveFocus(date, focusDay) {
      this.focusDate = this.clamp(date);
      this.render(focusDay);
    }

    onGridKey(event) {
      const current = this.focusDate;
      const moves = {
        ArrowLeft: () => addDays(current, -1),
        ArrowRight: () => addDays(current, 1),
        ArrowUp: () => addDays(current, -7),
        ArrowDown: () => addDays(current, 7),
        Home: () => addDays(current, -((current.getDay() + 6) % 7)),
        End: () => addDays(current, 6 - ((current.getDay() + 6) % 7)),
        PageUp: () => addMonths(current, event.shiftKey ? -12 : -1),
        PageDown: () => addMonths(current, event.shiftKey ? 12 : 1),
      };
      if (moves[event.key]) {
        event.preventDefault();
        this.moveFocus(moves[event.key](), true);
      }
    }

    /** Redraws the labels and the month that contains focusDate. */
    render(focusDay) {
      const texts = this.getTexts();
      const locale = this.getLocale();
      const focus = this.focusDate;
      const selected = parseISO(this.input.value);
      const now = new Date();
      const today = makeDate(now.getFullYear(), now.getMonth(), now.getDate());

      this.popup.setAttribute('aria-label', texts.chooseDate);
      this.prevYear.setAttribute('aria-label', texts.prevYear);
      this.prevMonth.setAttribute('aria-label', texts.prevMonth);
      this.nextMonth.setAttribute('aria-label', texts.nextMonth);
      this.nextYear.setAttribute('aria-label', texts.nextYear);
      this.todayButton.textContent = texts.today;

      const titleText = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(focus);
      this.title.textContent = titleText.charAt(0).toLocaleUpperCase(locale) + titleText.slice(1);

      const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short' });
      const longFormat = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      this.weekdays.textContent = '';
      for (let i = 0; i < 7; i += 1) {
        const monday = makeDate(2024, 0, 1 + i); // 1 Jan 2024 was a Monday
        const th = el('th', 'calendar-weekday', { scope: 'col', abbr: new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(monday) });
        th.textContent = weekdayFormat.format(monday).replace('.', '');
        this.weekdays.append(th);
      }

      const first = makeDate(focus.getFullYear(), focus.getMonth(), 1);
      let day = addDays(first, -((first.getDay() + 6) % 7));
      this.body.textContent = '';
      for (let week = 0; week < 6; week += 1) {
        const row = el('tr');
        for (let i = 0; i < 7; i += 1) {
          const cell = el('td', '', { role: 'gridcell' });
          const button = el('button', 'calendar-day', {
            type: 'button',
            'data-date': toISO(day),
            'aria-label': longFormat.format(day),
            tabindex: sameDay(day, focus) ? '0' : '-1',
          });
          button.textContent = String(day.getDate());
          button.classList.toggle('is-outside', day.getMonth() !== focus.getMonth());
          button.classList.toggle('is-selected', sameDay(day, selected));
          button.classList.toggle('is-today', sameDay(day, today));
          if (sameDay(day, selected)) {
            button.setAttribute('aria-pressed', 'true');
          }
          if (sameDay(day, today)) {
            button.setAttribute('aria-current', 'date');
          }
          button.disabled = !this.allowed(day);
          cell.append(button);
          row.append(cell);
          day = addDays(day, 1);
        }
        this.body.append(row);
      }

      if (focusDay) {
        const target = this.body.querySelector('[tabindex="0"]');
        if (target) {
          target.focus();
        }
      }
    }
  }

  window.DatePicker = DatePicker;
})();
