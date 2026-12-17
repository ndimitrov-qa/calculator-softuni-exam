/**
 * LeadPredictor – FunnelChart.
 *
 * Small dependency-free SVG chart: one row per campaign month with three
 * overlapping (not stacked) horizontal bars – prospects, leads, customers –
 * plus a tooltip that follows the pointer like the one in Chart.js.
 * Exposed as window.FunnelChart.
 */
(function (root) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const FONT_FAMILY =
    '"Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif';

  const DEFAULTS = {
    padTop: 22,
    padBottom: 20,
    padRight: 18,
    xTickLength: 8,
    yTickLength: 6,
    xLabelPad: 3,
    yLabelPad: 2,
    fontSize: 9,
    fontWeight: 600,
    gridColor: 'rgba(255, 255, 255, 0.07)',
    tickColor: 'rgba(203, 213, 225, 0.5)',
    animationMs: 700,
    series: [
      { key: 'prospects', color: '#656e7d', thickness: 0.9 },
      { key: 'leads', color: '#80899a', thickness: 0.78 },
      { key: 'customers', color: '#b8bdc9', thickness: 0.67 },
    ],
  };

  function svgEl(name, attrs, parent) {
    const node = document.createElementNS(SVG_NS, name);
    Object.keys(attrs).forEach((key) => node.setAttribute(key, attrs[key]));
    if (parent) {
      parent.appendChild(node);
    }
    return node;
  }

  function reducedMotion() {
    return Boolean(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /** Smallest 1-2-5 step whose tick labels do not overlap (at most 10 intervals, like Chart.js). */
  function chooseStep(max, plotWidth, labelWidth) {
    const maxIntervals = Math.max(1, Math.min(10, Math.floor(plotWidth / (labelWidth + 12))));
    for (let power = 1; power < 1e16; power *= 10) {
      for (const factor of [1, 2, 5]) {
        const step = factor * power;
        if (max / step <= maxIntervals) {
          return step;
        }
      }
    }
    return max;
  }

  /** When rows get thin (long campaigns) only every n-th month gets a label. */
  function chooseLabelEvery(pitch, fontSize) {
    const needed = (fontSize + 4) / pitch;
    for (const every of [1, 2, 3, 4, 6, 12, 24]) {
      if (every >= needed) {
        return every;
      }
    }
    return 60;
  }

  class FunnelChart {
    constructor(container, options) {
      this.container = container;
      this.opts = Object.assign({}, DEFAULTS, options);
      this.rows = [];
      this.texts = null;
      this.layout = null;
      this.size = { w: 0, h: 0 };
      this.widths = new Map(); // bar widths currently on screen, used to animate changes
      this.pointer = null;
      this.raf = 0;

      this.svg = svgEl('svg', { class: 'chart-svg', 'aria-hidden': 'true', focusable: 'false' }, container);

      this.tooltip = document.createElement('div');
      this.tooltip.className = 'chart-tooltip';
      this.tooltip.setAttribute('aria-hidden', 'true');
      this.tooltip.dataset.testid = 'chart-tooltip';
      this.tooltip.hidden = true;
      container.appendChild(this.tooltip);

      this.empty = document.createElement('p');
      this.empty.className = 'chart-empty';
      this.empty.dataset.testid = 'chart-empty';
      this.empty.hidden = true;
      container.appendChild(this.empty);

      // Same data as the bars, for screen readers and automated tests.
      this.table = document.createElement('table');
      this.table.className = 'visually-hidden';
      this.table.dataset.testid = 'chart-table';
      container.appendChild(this.table);

      this.ctx = document.createElement('canvas').getContext('2d');

      this.svg.addEventListener('pointermove', (event) => this.onPointer(event));
      this.svg.addEventListener('pointerdown', (event) => this.onPointer(event));
      this.svg.addEventListener('pointerleave', (event) => {
        if (event.pointerType !== 'touch') {
          this.pointer = null;
          this.hideTooltip();
        }
      });
      document.addEventListener('pointerdown', (event) => {
        if (!this.svg.contains(event.target)) {
          this.pointer = null;
          this.hideTooltip();
        }
      });

      if ('ResizeObserver' in root) {
        this.resizeObserver = new ResizeObserver(() => {
          const w = Math.round(container.clientWidth);
          const h = Math.round(container.clientHeight);
          if (w !== this.size.w || h !== this.size.h) {
            this.render(false);
          }
        });
        this.resizeObserver.observe(container);
      } else {
        root.addEventListener('resize', () => this.render(false));
      }
    }

    /**
     * @param {Array<{month:number, prospects:number, leads:number, customers:number}>} rows
     * @param {object} texts  translated labels and number formatters
     * @param {string} [emptyMessage]  shown instead of the chart when rows is empty
     */
    setData(rows, texts, emptyMessage) {
      this.rows = Array.isArray(rows) ? rows : [];
      this.texts = texts;
      this.empty.textContent = emptyMessage || '';
      this.empty.hidden = !(this.rows.length === 0 && emptyMessage);
      this.renderTable();
      this.render(true);
    }

    render(animate) {
      const W = Math.round(this.container.clientWidth);
      const H = Math.round(this.container.clientHeight);
      this.size = { w: W, h: H };

      const svg = this.svg;
      svg.setAttribute('width', W);
      svg.setAttribute('height', H);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.textContent = '';
      root.cancelAnimationFrame(this.raf);
      this.layout = null;

      const rows = this.rows;
      const T = this.texts;
      if (!W || !H || !rows.length || !T) {
        this.hideTooltip();
        return;
      }

      const o = this.opts;
      this.ctx.font = `${o.fontWeight} ${o.fontSize}px ${FONT_FAMILY}`;
      const measure = (text) => this.ctx.measureText(text).width;

      const dataMax = rows.reduce((max, r) => Math.max(max, r.prospects, r.leads, r.customers), 0);
      const axisMax = dataMax > 0 ? dataMax : 10;

      // Left side: rotated axis title, month numbers, tick marks.
      const monthLabels = rows.map((r) => T.monthLabel(r.month));
      const labelWidth = monthLabels.reduce((max, text) => Math.max(max, measure(text)), 0);
      const titleBand = Math.round(o.fontSize * 1.5);
      const left = Math.ceil(titleBand + labelWidth + o.yLabelPad + o.yTickLength);
      const top = o.padTop;
      const bottom = H - (o.padBottom + Math.round(o.fontSize * 1.2) + o.xLabelPad + o.xTickLength);
      let right = W - o.padRight;

      // X axis: 0 .. biggest value, ticks every "nice" step; the last label must stay inside.
      let ticks = [0];
      for (let pass = 0; pass < 3; pass += 1) {
        const step = chooseStep(axisMax, right - left, measure(T.tick(axisMax)));
        ticks = [];
        for (let v = 0; v <= axisMax; v += step) {
          ticks.push(v);
        }
        const last = ticks[ticks.length - 1];
        const lastX = left + (last / axisMax) * (right - left);
        const overflow = lastX + measure(T.tick(last)) / 2 - (W - 1);
        if (overflow <= 0.5) {
          break;
        }
        right -= Math.ceil(overflow);
      }

      const plotW = right - left;
      const plotH = bottom - top;
      const pitch = plotH / rows.length;
      const x = (value) => left + (value / axisMax) * plotW;
      const crisp = (value) => Math.round(value) + 0.5;
      const every = chooseLabelEvery(pitch, o.fontSize);
      this.layout = { W, H, left, right, top, bottom, pitch, x, rows };

      // Grid lines and tick marks.
      const grid = svgEl('g', { class: 'chart-grid', 'shape-rendering': 'crispEdges' }, svg);
      ticks.forEach((v) => {
        const gx = crisp(x(v));
        svgEl('line', { x1: gx, x2: gx, y1: top, y2: bottom, stroke: o.gridColor }, grid);
        svgEl('line', { x1: gx, x2: gx, y1: bottom, y2: bottom + o.xTickLength, stroke: o.tickColor }, grid);
      });
      rows.forEach((r, i) => {
        if (i % every !== 0) {
          return;
        }
        const gy = crisp(top + pitch * (i + 0.5));
        svgEl('line', { x1: left, x2: right, y1: gy, y2: gy, stroke: o.gridColor }, grid);
        svgEl('line', { x1: left - o.yTickLength, x2: left, y1: gy, y2: gy, stroke: o.tickColor }, grid);
      });

      // Bars: prospects (back), leads, customers (front).
      const bars = svgEl('g', { class: 'chart-bars', 'shape-rendering': 'crispEdges' }, svg);
      const items = [];
      const liveKeys = new Set();
      rows.forEach((r, i) => {
        const cy = top + pitch * (i + 0.5);
        o.series.forEach((s) => {
          const height = pitch * s.thickness;
          const target = Math.max(0, x(r[s.key]) - left - 1);
          const key = `${r.month}:${s.key}`;
          const from = animate ? this.widths.get(key) || 0 : target;
          const rect = svgEl(
            'rect',
            {
              x: left + 1,
              y: (cy - height / 2).toFixed(2),
              width: from.toFixed(2),
              height: height.toFixed(2),
              fill: s.color,
              'data-month': r.month,
              'data-series': s.key,
              'data-value': r[s.key],
            },
            bars
          );
          items.push({ rect, key, from, to: target });
          liveKeys.add(key);
        });
      });
      Array.from(this.widths.keys()).forEach((key) => {
        if (!liveKeys.has(key)) {
          this.widths.delete(key);
        }
      });

      // Labels.
      const labels = svgEl(
        'g',
        {
          class: 'chart-labels',
          'font-family': FONT_FAMILY,
          'font-size': o.fontSize,
          'font-weight': o.fontWeight,
        },
        svg
      );
      const xLabelY = bottom + o.xTickLength + o.xLabelPad + o.fontSize * 0.6;
      ticks.forEach((v) => {
        const text = svgEl('text', { x: x(v).toFixed(2), y: xLabelY.toFixed(2), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, labels);
        text.textContent = T.tick(v);
      });
      rows.forEach((r, i) => {
        if (i % every !== 0) {
          return;
        }
        const text = svgEl(
          'text',
          {
            x: left - o.yTickLength - o.yLabelPad,
            y: (top + pitch * (i + 0.5)).toFixed(2),
            'text-anchor': 'end',
            'dominant-baseline': 'central',
          },
          labels
        );
        text.textContent = monthLabels[i];
      });
      const title = svgEl(
        'text',
        {
          transform: `translate(${(o.fontSize * 0.85).toFixed(2)} ${(top + plotH / 2).toFixed(2)}) rotate(-90)`,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        },
        labels
      );
      title.textContent = T.axisTitle;

      this.animate(items, animate && !reducedMotion());
      this.refreshTooltip();
    }

    animate(items, enabled) {
      const apply = (progress) => {
        items.forEach((item) => {
          const width = Math.max(0, item.from + (item.to - item.from) * progress);
          item.rect.setAttribute('width', width.toFixed(2));
          this.widths.set(item.key, width);
        });
      };
      const moving = items.some((item) => Math.abs(item.to - item.from) > 0.5);
      if (!enabled || !moving) {
        apply(1);
        return;
      }
      const start = root.performance.now();
      const duration = this.opts.animationMs;
      const frame = (now) => {
        // the frame timestamp can be slightly older than `start`, so clamp to [0, 1]
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        apply(1 - Math.pow(1 - t, 4)); // easeOutQuart
        if (t < 1) {
          this.raf = root.requestAnimationFrame(frame);
        }
      };
      this.raf = root.requestAnimationFrame(frame);
    }

    onPointer(event) {
      const box = this.svg.getBoundingClientRect();
      this.pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      this.refreshTooltip();
    }

    refreshTooltip() {
      const L = this.layout;
      const p = this.pointer;
      if (!L || !p) {
        this.hideTooltip();
        return;
      }
      const index = Math.floor((p.y - L.top) / L.pitch);
      const row = L.rows[index];
      if (!row) {
        this.hideTooltip();
        return;
      }
      const cy = L.top + L.pitch * (index + 0.5);
      const halfHeight = (L.pitch * this.opts.series[0].thickness) / 2;
      const ends = this.opts.series.map((s) => L.x(row[s.key]));
      const reach = Math.max(L.left + 6, ...ends);
      if (Math.abs(p.y - cy) > halfHeight || p.x < L.left - 2 || p.x > reach) {
        this.hideTooltip();
        return;
      }
      // Anchor at the middle of the bar closest to the pointer (Chart.js "nearest" positioner).
      let anchor = L.left;
      let best = Infinity;
      ends.forEach((end) => {
        const middle = (L.left + end) / 2;
        const distance = Math.abs(middle - p.x);
        if (distance < best) {
          best = distance;
          anchor = middle;
        }
      });
      this.showTooltip(row, anchor, cy);
    }

    showTooltip(row, anchorX, anchorY) {
      const T = this.texts;
      const L = this.layout;
      const tip = this.tooltip;
      const lines = [T.monthTitle(row.month)].concat(
        this.opts.series.map((s) => `${T.series[s.key]}: ${T.formatNumber(row[s.key])}`)
      );
      const content = lines.join('\n');
      if (tip.dataset.content !== content) {
        tip.textContent = '';
        lines.forEach((line) => {
          const div = document.createElement('div');
          div.textContent = line;
          tip.appendChild(div);
        });
        tip.dataset.content = content;
      }
      tip.dataset.month = row.month;

      const wasHidden = tip.hidden;
      tip.hidden = false;
      const width = tip.offsetWidth;
      const height = tip.offsetHeight;
      const offset = 8; // caret + gap

      let side = 'left';
      let leftPos = anchorX + offset;
      if (leftPos + width > L.W) {
        side = 'right';
        leftPos = Math.max(0, anchorX - offset - width);
      }
      const topPos = Math.min(Math.max(anchorY - height / 2, 0), Math.max(0, L.H - height));

      tip.dataset.side = side;
      tip.style.setProperty('--caret-y', `${(anchorY - topPos).toFixed(1)}px`);
      if (wasHidden) {
        tip.classList.add('is-entering');
      }
      tip.style.transform = `translate(${leftPos.toFixed(1)}px, ${topPos.toFixed(1)}px)`;
      if (wasHidden) {
        void tip.offsetWidth; // apply the position before re-enabling the transition
        tip.classList.remove('is-entering');
      }
    }

    hideTooltip() {
      this.tooltip.hidden = true;
    }

    renderTable() {
      const T = this.texts;
      const table = this.table;
      table.textContent = '';
      if (!T || !this.rows.length) {
        return;
      }
      const caption = document.createElement('caption');
      caption.textContent = T.caption;
      table.appendChild(caption);

      const headRow = table.createTHead().insertRow();
      [T.monthColumn, T.series.prospects, T.series.leads, T.series.customers].forEach((heading) => {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = heading;
        headRow.appendChild(th);
      });

      const body = table.createTBody();
      this.rows.forEach((r) => {
        const tr = body.insertRow();
        tr.dataset.month = r.month;
        const th = document.createElement('th');
        th.scope = 'row';
        th.textContent = T.monthLabel(r.month);
        tr.appendChild(th);
        ['prospects', 'leads', 'customers'].forEach((key) => {
          const td = document.createElement('td');
          td.dataset.series = key;
          td.textContent = T.formatNumber(r[key]);
          tr.appendChild(td);
        });
      });
    }
  }

  root.FunnelChart = FunnelChart;
})(window);
