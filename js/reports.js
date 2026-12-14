/* ==========================================================
   SupplyChainPro - reports.js
   Analytics & Reports: overview charts, supplier performance,
   cost analysis, lead time tracking and the full alert list.
   Every report can be exported to CSV or printed / saved as PDF.
   ========================================================== */

Pages.reports = {
  title: 'Analytics & Reports',
  allowed: () => Auth.can('view-reports'),
  state: { tab: 'overview', months: 6 },

  enter(params) { if (params.tab) this.state.tab = params.tab; },

  render(view) {
    const s = this.state;
    const months = lastMonths(s.months);
    const from = months[0] + '-01';
    const data = {
      months, from,
      orders: Store.where('orders', o => o.order_date >= from),
      pos: Store.where('purchaseOrders', p => p.order_date >= from && p.status !== 'Planned'),
      ships: Store.where('shipments', x => x.ship_date >= from)
    };
    view.innerHTML = UI.pageHead('Analytics & Reports', 'How the supply chain is performing',
      `<select id="rp-range" aria-label="Period" style="width:auto">${[[3, 'Last 3 months'], [6, 'Last 6 months'], [12, 'Last 12 months']].map(([v, l]) => `<option value="${v}" ${s.months === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
       <button class="btn" id="rp-csv"><i class="fa-solid fa-download"></i>Export CSV</button>
       <button class="btn primary" id="rp-print"><i class="fa-solid fa-print"></i>Print / PDF</button>`) +
      UI.tabs([['overview', 'Overview'], ['suppliers', 'Supplier performance'], ['cost', 'Cost analysis'], ['lead', 'Lead time'], ['alerts', 'Alerts', SC.alerts().length]], s.tab) +
      `<div id="rp-body"></div>`;
    $$('.tabs button', view).forEach(b => b.onclick = () => { s.tab = b.dataset.tab; App.render(); });
    $('#rp-range').onchange = e => { s.months = Number(e.target.value); App.render(); };
    $('#rp-print').onclick = () => window.print();
    const box = $('#rp-body', view);
    const csv = this[s.tab](box, data);
    $('#rp-csv').onclick = () => csv ? exportCSV('report-' + s.tab, csv.rows, csv.cols) : toast('Nothing to export', 'error');
  },

  /* ---------- overview ---------- */
  overview(box, d) {
    const sales = d.months.map(m => sum(d.orders.filter(o => monthKey(o.order_date) === m), o => o.total));
    const buys = d.months.map(m => sum(d.pos.filter(p => monthKey(p.order_date) === m), p => p.total));
    const counts = d.months.map(m => d.orders.filter(o => monthKey(o.order_date) === m).length);
    const prodRev = {};
    d.orders.forEach(o => o.items.forEach(l => { prodRev[l.product_id] = (prodRev[l.product_id] || 0) + l.qty * l.price; }));
    const top = Object.entries(prodRev).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, v]) => ({ label: SC.pName(id), value: v, display: rupeesShort(v) }));
    const catStock = groupSum(Store.all('products'), p => p.category, p => SC.stock(p) * p.unit_cost);
    const statusParts = STATUSES.map(st => ({ label: st, value: d.orders.filter(o => o.status === st).length, color: Charts.STATUS_COLORS[st] }));
    const revenue = sum(d.orders, o => o.total);
    const cogs = sum(d.orders.flatMap(o => o.items), l => l.qty * (SC.product(l.product_id)?.unit_cost || 0));
    box.innerHTML = `
      <div class="grid g-4">
        <div class="card kpi"><span class="k-label">Revenue</span><span class="k-value">${rupeesShort(revenue)}</span><span class="k-sub">${d.orders.length} orders</span></div>
        <div class="card kpi"><span class="k-label">Purchases</span><span class="k-value">${rupeesShort(sum(d.pos, p => p.total))}</span><span class="k-sub">${d.pos.length} purchase orders</span></div>
        <div class="card kpi"><span class="k-label">Gross margin</span><span class="k-value">${pct(revenue - cogs, revenue)}%</span><span class="k-sub">${rupeesShort(revenue - cogs)} after product cost</span></div>
        <div class="card kpi"><span class="k-label">Avg. order value</span><span class="k-value">${rupeesShort(d.orders.length ? revenue / d.orders.length : 0)}</span><span class="k-sub">per customer order</span></div>
      </div>
      <div class="grid g-main mt">
        <div class="card"><div class="card-head"><h3>Sales vs purchases</h3><div class="legend"><span><i style="background:#0EA5E9"></i>Sales</span><span><i style="background:#0F4C75"></i>Purchases</span></div></div>
          <div class="card-body">${Charts.line({ labels: d.months.map(monthLabel), series: [{ name: 'Sales', values: sales, color: '#0EA5E9' }, { name: 'Purchases', values: buys, color: '#0F4C75', dashed: true }], fmt: rupeesShort })}</div></div>
        <div class="card"><div class="card-head"><h3>Orders by status</h3></div><div class="card-body">${Charts.donut(statusParts, 'orders')}</div></div>
      </div>
      <div class="grid g-3 mt">
        <div class="card"><div class="card-head"><h3>Orders per month</h3></div><div class="card-body">${Charts.bars({ labels: d.months.map(monthLabel), series: [{ name: 'Orders', values: counts }], height: 210, width: 360 })}</div></div>
        <div class="card"><div class="card-head"><h3>Top products by revenue</h3></div><div class="card-body">${Charts.hbars(top)}</div></div>
        <div class="card"><div class="card-head"><h3>Stock value by category</h3></div><div class="card-body">${Charts.hbars(Object.entries(catStock).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, display: rupeesShort(v) })), '#0F4C75')}</div></div>
      </div>`;
    return { rows: d.months.map((m, i) => ({ m, s: sales[i], b: buys[i], c: counts[i] })), cols: [{ label: 'Month', value: r => monthLabel(r.m) }, { label: 'Orders', value: 'c' }, { label: 'Sales (INR)', value: 's' }, { label: 'Purchases (INR)', value: 'b' }] };
  },

  /* ---------- supplier performance ---------- */
  suppliers(box, d) {
    const rows = Store.all('suppliers').map(x => {
      const st = SC.supplierStats(x.id);
      const spend = sum(d.pos.filter(p => p.supplier_id === x.id), p => p.total);
      const score = Math.round((x.rating / 5) * 40 + ((st.onTimePct ?? 70) / 100) * 40 + (st.avgLead == null ? 10 : Math.max(0, 20 - Math.max(0, st.avgLead - x.lead_min) * 3)));
      return { ...x, st, spend, score };
    }).sort((a, b) => b.score - a.score);
    const state = { sort: null, dir: 1 };
    const cols = [
      { key: 'rank', label: '#', sort: false, cell: r => `<b>${rows.indexOf(r) + 1}</b>` },
      { key: 'name', label: 'Supplier', main: true, cell: r => `<b>${esc(r.name)}</b><small>${esc(r.category)}</small>` },
      { key: 'rating', label: 'Rating', cell: r => `${stars(r.rating)} ${r.rating.toFixed(1)}` },
      { key: 'ontime', label: 'On time', num: true, cell: r => r.st.onTimePct == null ? '-' : r.st.onTimePct + '%' },
      { key: 'lead', label: 'Avg lead (promised)', num: true, cell: r => `${r.st.avgLead ?? '-'} d <span class="small muted">(${esc(r.lead_time)})</span>` },
      { key: 'orders', label: 'POs', num: true, cell: r => r.st.orders },
      { key: 'spend', label: 'Spend in period', num: true, cell: r => rupees(r.spend) },
      { key: 'score', label: 'Score', num: true, cell: r => `<span class="score">${r.score}<small>/100</small></span>` }
    ];
    const withData = rows.filter(r => r.st.onTimePct != null);
    box.innerHTML = `<div class="grid g-main">
      <div class="card"><div class="card-head"><h3>Supplier scorecard</h3><span class="muted">Score = rating 40% + on-time 40% + lead time 20%</span></div>${UI.table('rp-sup', cols, rows, state)}</div>
      <div class="grid" style="align-content:start">
        <div class="card"><div class="card-head"><h3>On-time delivery %</h3></div><div class="card-body">${Charts.hbars(withData.map(r => ({ label: r.name, value: r.st.onTimePct, display: r.st.onTimePct + '%', color: r.st.onTimePct >= 85 ? '#10B981' : r.st.onTimePct >= 70 ? '#F59E0B' : '#EF4444' })))}</div></div>
        <div class="card"><div class="card-head"><h3>Watch list</h3></div><div class="card-body small">${rows.filter(r => r.score < 70 || r.status === 'On Hold').map(r => `<p style="margin-bottom:8px"><b>${esc(r.name)}</b> - ${r.status === 'On Hold' ? 'on hold, ' : ''}score ${r.score}${r.st.onTimePct != null && r.st.onTimePct < 80 ? `, only ${r.st.onTimePct}% on time` : ''}</p>`).join('') || '<p class="muted">All suppliers are performing well.</p>'}</div></div>
      </div></div>`;
    return { rows, cols: [{ label: 'Supplier', value: 'name' }, { label: 'Category', value: 'category' }, { label: 'Rating', value: 'rating' }, { label: 'On time %', value: r => r.st.onTimePct ?? '' }, { label: 'Avg lead days', value: r => r.st.avgLead ?? '' }, { label: 'Promised lead', value: 'lead_time' }, { label: 'POs', value: r => r.st.orders }, { label: 'Spend (INR)', value: 'spend' }, { label: 'Score', value: 'score' }] };
  },

  /* ---------- cost analysis ---------- */
  cost(box, d) {
    const bySup = groupSum(d.pos, p => SC.sName(p.supplier_id), p => p.total);
    const byCat = {};
    d.pos.forEach(p => p.items.forEach(l => { const c = SC.product(l.product_id)?.category || 'Other'; byCat[c] = (byCat[c] || 0) + l.qty * l.unit_cost; }));
    const freight = groupSum(d.ships, x => SC.carrier(x.carrier_id)?.name || '-', x => x.cost);
    const monthly = d.months.map(m => sum(d.pos.filter(p => monthKey(p.order_date) === m), p => p.total));
    const monthlyFreight = d.months.map(m => sum(d.ships.filter(x => monthKey(x.ship_date) === m), x => x.cost));
    const holding = sum(Store.all('products'), p => SC.stock(p) * p.unit_cost) * 0.2 / 12;
    const total = sum(d.pos, p => p.total) + sum(d.ships, x => x.cost);
    const toRows = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, display: rupeesShort(v) }));
    box.innerHTML = `
      <div class="grid g-4">
        <div class="card kpi"><span class="k-label">Total supply chain cost</span><span class="k-value">${rupeesShort(total)}</span><span class="k-sub">purchases + freight</span></div>
        <div class="card kpi"><span class="k-label">Purchases</span><span class="k-value">${rupeesShort(sum(d.pos, p => p.total))}</span><span class="k-sub">${pct(sum(d.pos, p => p.total), total)}% of cost</span></div>
        <div class="card kpi"><span class="k-label">Freight</span><span class="k-value">${rupeesShort(sum(d.ships, x => x.cost))}</span><span class="k-sub">${d.ships.length} shipments · ${rupees(d.ships.length ? sum(d.ships, x => x.cost) / d.ships.length : 0)} avg</span></div>
        <div class="card kpi"><span class="k-label">Holding cost / month</span><span class="k-value">${rupeesShort(holding)}</span><span class="k-sub">estimated at 20% a year of stock value</span></div>
      </div>
      <div class="grid g-2 mt">
        <div class="card"><div class="card-head"><h3>Monthly spend</h3><div class="legend"><span><i style="background:#0F4C75"></i>Purchases</span><span><i style="background:#7DD3FC"></i>Freight</span></div></div>
          <div class="card-body">${Charts.bars({ labels: d.months.map(monthLabel), series: [{ name: 'Purchases', values: monthly, color: '#0F4C75' }, { name: 'Freight', values: monthlyFreight, color: '#7DD3FC' }], fmt: rupeesShort })}</div></div>
        <div class="card"><div class="card-head"><h3>Spend by supplier</h3></div><div class="card-body">${Charts.hbars(toRows(bySup))}</div></div>
        <div class="card"><div class="card-head"><h3>Spend by category</h3></div><div class="card-body">${Charts.hbars(toRows(byCat), '#0F4C75')}</div></div>
        <div class="card"><div class="card-head"><h3>Freight by carrier</h3></div><div class="card-body">${Charts.hbars(toRows(freight), '#7DD3FC')}</div></div>
      </div>`;
    return { rows: toRows(bySup), cols: [{ label: 'Supplier', value: 'label' }, { label: 'Spend (INR)', value: 'value' }] };
  },

  /* ---------- lead time tracking ---------- */
  lead(box, d) {
    const done = Store.where('purchaseOrders', p => p.status === 'Completed' && p.received_date && p.order_date >= d.from);
    const bySup = Store.all('suppliers').map(x => {
      const mine = done.filter(p => p.supplier_id === x.id);
      return { name: x.name, promised: x.lead_max, actual: mine.length ? Math.round(avg(mine, p => daysBetween(p.order_date, p.received_date)) * 10) / 10 : null, n: mine.length };
    }).filter(r => r.actual != null);
    const delivered = d.orders.filter(o => o.status === 'Completed' && o.shipment_id);
    const cycle = delivered.map(o => { const sh = Store.get('shipments', o.shipment_id); return sh && sh.delivered_date ? daysBetween(o.order_date, sh.delivered_date) : null; }).filter(v => v != null);
    const monthLead = d.months.map(m => { const l = done.filter(p => monthKey(p.received_date) === m); return l.length ? Math.round(avg(l, p => daysBetween(p.order_date, p.received_date)) * 10) / 10 : 0; });
    const rows = done.slice().sort((a, b) => b.received_date.localeCompare(a.received_date));
    const cols = [
      { key: 'id', label: 'PO', main: true, cell: p => `<a class="code" href="#procurement?id=${p.id}"><b>${p.id}</b></a><small>${esc(SC.sName(p.supplier_id))}</small>` },
      { key: 'order_date', label: 'Ordered', cell: p => fmtShort(p.order_date) },
      { key: 'received_date', label: 'Received', cell: p => fmtShort(p.received_date) },
      { key: 'lead', label: 'Lead time', num: true, sort: p => daysBetween(p.order_date, p.received_date), cell: p => daysBetween(p.order_date, p.received_date) + ' d' },
      { key: 'late', label: 'vs expected', num: true, sort: p => daysBetween(p.expected_date, p.received_date), cell: p => { const l = daysBetween(p.expected_date, p.received_date); return l > 0 ? pill('+' + l + ' d late', 'red') : pill(l === 0 ? 'On the day' : Math.abs(l) + ' d early', 'green'); } }
    ];
    box.innerHTML = `
      <div class="grid g-4">
        <div class="card kpi"><span class="k-label">Avg. supplier lead time</span><span class="k-value">${done.length ? (avg(done, p => daysBetween(p.order_date, p.received_date))).toFixed(1) : '-'} d</span><span class="k-sub">${done.length} POs received</span></div>
        <div class="card kpi"><span class="k-label">POs on time</span><span class="k-value">${pct(done.filter(p => p.received_date <= p.expected_date).length, done.length)}%</span><span class="k-sub">received by expected date</span></div>
        <div class="card kpi"><span class="k-label">Order cycle time</span><span class="k-value">${cycle.length ? (avg(cycle, v => v)).toFixed(1) : '-'} d</span><span class="k-sub">order placed to delivered</span></div>
        <div class="card kpi"><span class="k-label">Longest lead</span><span class="k-value">${done.length ? Math.max(...done.map(p => daysBetween(p.order_date, p.received_date))) : '-'} d</span><span class="k-sub">single PO in period</span></div>
      </div>
      <div class="grid g-2 mt">
        <div class="card"><div class="card-head"><h3>Promised vs actual (days)</h3><div class="legend"><span><i style="background:#7DD3FC"></i>Promised</span><span><i style="background:#0EA5E9"></i>Actual</span></div></div>
          <div class="card-body">${Charts.bars({ labels: bySup.map(r => r.name.split(' ')[0]), series: [{ name: 'Promised', values: bySup.map(r => r.promised), color: '#7DD3FC' }, { name: 'Actual', values: bySup.map(r => r.actual), color: '#0EA5E9' }] })}</div></div>
        <div class="card"><div class="card-head"><h3>Average lead time by month</h3></div><div class="card-body">${Charts.line({ labels: d.months.map(monthLabel), series: [{ name: 'Lead time (days)', values: monthLead }] })}</div></div>
      </div>
      <div class="card mt"><div class="card-head"><h3>Received purchase orders</h3></div>${UI.table('rp-lead', cols, rows, { sort: null, dir: 1 })}</div>`;
    return { rows, cols: [{ label: 'PO', value: 'id' }, { label: 'Supplier', value: p => SC.sName(p.supplier_id) }, { label: 'Ordered', value: 'order_date' }, { label: 'Expected', value: 'expected_date' }, { label: 'Received', value: 'received_date' }, { label: 'Lead days', value: p => daysBetween(p.order_date, p.received_date) }, { label: 'Days late', value: p => Math.max(0, daysBetween(p.expected_date, p.received_date)) }] };
  },

  /* ---------- alerts ---------- */
  alerts(box) {
    const list = SC.alerts();
    box.innerHTML = `<div class="card"><div class="card-head"><h3>All alerts</h3><span class="muted">Worked out live from stock, shipments, POs and contracts</span></div>
      ${list.length ? `<ul class="attention">${list.map(a => `<li class="${a.level}"><span class="dot"><i class="fa-solid ${a.icon}"></i></span><span class="t">${esc(a.text)}</span><a class="btn sm" href="${esc(a.link)}">Open</a></li>`).join('')}</ul>` : '<div class="all-clear"><i class="fa-solid fa-circle-check"></i>No alerts right now.</div>'}</div>`;
    return { rows: list, cols: [{ label: 'Level', value: 'level' }, { label: 'Alert', value: 'text' }] };
  }
};
