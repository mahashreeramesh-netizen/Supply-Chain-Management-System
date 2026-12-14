/* ==========================================================
   SupplyChainPro - charts.js
   Hand-made SVG charts (no chart library needed):
   - Charts.bars()   grouped bar chart by month
   - Charts.line()   line chart with dots
   - Charts.donut()  donut with legend
   - Charts.hbars()  horizontal bars for rankings
   ========================================================== */

const Charts = (() => {
  const COLORS = ['#0EA5E9', '#0F4C75', '#7DD3FC', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  // a "nice" top value for the y axis (e.g. 87 -> 100, 4300 -> 5000)
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }

  function axis(W, H, pad, max, fmt) {
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (H - pad.t - pad.b) * (1 - i / 4);
      g += `<line class="grid-line" x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}"/>`;
      g += `<text x="${pad.l - 8}" y="${y + 4}" text-anchor="end">${fmt(max * i / 4)}</text>`;
    }
    return g;
  }

  /* series: [{ name, color, values: [] }], labels: [] */
  function bars({ labels, series, fmt = num, height = 230, width = 640 }) {
    const W = width, H = height, pad = { t: 10, r: 8, b: 26, l: 52 };
    const max = niceMax(Math.max(1, ...series.flatMap(s => s.values)));
    const cw = (W - pad.l - pad.r) / labels.length;
    const bw = Math.min(22, (cw * 0.7) / series.length);
    let g = axis(W, H, pad, max, fmt);
    labels.forEach((lb, i) => {
      const x0 = pad.l + cw * i + (cw - bw * series.length) / 2;
      series.forEach((s, k) => {
        const v = s.values[i] || 0;
        const h = (H - pad.t - pad.b) * v / max;
        g += `<rect class="bar" x="${x0 + k * bw}" y="${H - pad.b - h}" width="${bw - 3}" height="${Math.max(0, h)}" rx="3" fill="${s.color || COLORS[k]}"><title>${esc(s.name)} - ${esc(lb)}: ${esc(fmt(v))}</title></rect>`;
      });
      g += `<text x="${pad.l + cw * i + cw / 2}" y="${H - 8}" text-anchor="middle">${esc(lb)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  }

  function line({ labels, series, fmt = num, height = 220, width = 640 }) {
    const W = width, H = height, pad = { t: 12, r: 12, b: 26, l: 46 };
    const max = niceMax(Math.max(1, ...series.flatMap(s => s.values)));
    const step = (W - pad.l - pad.r) / Math.max(1, labels.length - 1);
    let g = axis(W, H, pad, max, fmt);
    series.forEach((s, k) => {
      const color = s.color || COLORS[k];
      const pts = s.values.map((v, i) => [pad.l + step * i, H - pad.b - (H - pad.t - pad.b) * (v || 0) / max]);
      if (k === 0) g += `<path d="M${pts.map(p => p.join(',')).join(' L')} L${pts[pts.length - 1][0]},${H - pad.b} L${pad.l},${H - pad.b} Z" fill="${color}" opacity=".08"/>`;
      g += `<path d="M${pts.map(p => p.join(',')).join(' L')}" fill="none" stroke="${color}" stroke-width="2.2" ${s.dashed ? 'stroke-dasharray="5 4"' : ''}/>`;
      pts.forEach((p, i) => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="var(--surface)" stroke="${color}" stroke-width="2"><title>${esc(s.name)} - ${esc(labels[i])}: ${esc(fmt(s.values[i]))}</title></circle>`; });
    });
    labels.forEach((lb, i) => { g += `<text x="${pad.l + step * i}" y="${H - 8}" text-anchor="middle">${esc(lb)}</text>`; });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  }

  /* parts: [{ label, value, color }] */
  function donut(parts, centerLabel = 'Total') {
    const total = sum(parts, p => p.value);
    const R = 60, C = 2 * Math.PI * R;
    let offset = 0, rings = '';
    parts.forEach((p, i) => {
      const len = total ? C * p.value / total : 0;
      rings += `<circle r="${R}" cx="75" cy="75" fill="none" stroke="${p.color || COLORS[i]}" stroke-width="18" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 75 75)"><title>${esc(p.label)}: ${p.value}</title></circle>`;
      offset += len;
    });
    const legend = parts.map((p, i) => `<div><i style="background:${p.color || COLORS[i]}"></i>${esc(p.label)}<b>${num(p.value)}</b></div>`).join('');
    return `<div class="donut-wrap"><svg viewBox="0 0 150 150" role="img">
      <circle r="${R}" cx="75" cy="75" fill="none" stroke="var(--line-2)" stroke-width="18"/>${rings}
      <text x="75" y="72" text-anchor="middle" style="font-size:24px;font-weight:600;fill:var(--ink)">${num(total)}</text>
      <text x="75" y="92" text-anchor="middle" style="font-size:11px;fill:var(--muted)">${esc(centerLabel)}</text></svg>
      <div class="donut-legend">${legend}</div></div>`;
  }

  /* rows: [{ label, value, display }] */
  function hbars(rows, color = '#0EA5E9') {
    const max = Math.max(1, ...rows.map(r => r.value));
    return `<div class="hbar">${rows.map(r => `
      <div class="hbar-row"><span class="lbl" title="${esc(r.label)}">${esc(r.label)}</span>
      <span class="track"><span style="width:${Math.round(r.value / max * 100)}%;background:${r.color || color}"></span></span>
      <b>${esc(r.display ?? num(r.value))}</b></div>`).join('')}</div>`;
  }

  const STATUS_COLORS = { 'Planned': '#8B5CF6', 'In Progress': '#0EA5E9', 'Pending': '#F59E0B', 'Completed': '#10B981', 'Delayed': '#EF4444' };

  return { bars, line, donut, hbars, COLORS, STATUS_COLORS };
})();
