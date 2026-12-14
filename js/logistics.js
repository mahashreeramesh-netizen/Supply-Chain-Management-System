/* ==========================================================
   SupplyChainPro - logistics.js
   Logistics & Shipping: inbound and outbound shipments, tracking
   updates (checkpoints), delivery confirmation and carriers.
   ========================================================== */

Pages.logistics = {
  title: 'Logistics',
  state: { tab: 'shipments', q: '', dir: '', status: '', sort: 'ship_date', sdir: -1, cSort: 'name', cDir: 1 },

  enter(params) {
    if (params.tab) this.state.tab = params.tab;
    if (params.status) { this.state.status = params.status; this.state.tab = 'shipments'; }
    if (params.id) this.state.tab = 'shipments';
  },
  open(params) { if (params.id) this.openShipment(params.id); },

  // how far along the route a shipment is (0-100)
  progress(s) {
    if (s.status === 'Completed') return 100;
    if (s.status === 'Pending' || s.status === 'Planned') return 0;
    const total = Math.max(1, daysBetween(s.ship_date, s.eta));
    const done = daysBetween(s.ship_date, todayStr());
    return Math.max(8, Math.min(s.status === 'Delayed' ? 85 : 92, Math.round(done / total * 100)));
  },

  carrierStats(id) {
    const list = Store.where('shipments', s => s.carrier_id === id);
    const done = list.filter(s => s.status === 'Completed' && s.delivered_date);
    const onTime = done.filter(s => s.delivered_date <= s.eta).length;
    return {
      count: list.length, active: list.filter(s => s.status !== 'Completed').length,
      onTimePct: done.length ? Math.round(onTime / done.length * 100) : null,
      transit: done.length ? (avg(done, s => daysBetween(s.ship_date, s.delivered_date))).toFixed(1) : null,
      cost: sum(list, s => s.cost)
    };
  },

  render(view) {
    const s = this.state;
    const all = Store.all('shipments');
    const done = all.filter(x => x.status === 'Completed' && x.delivered_date);
    const onTime = pct(done.filter(x => x.delivered_date <= x.eta).length, done.length);
    const monthCost = sum(all.filter(x => monthKey(x.ship_date) === monthKey(todayStr())), x => x.cost);
    view.innerHTML = UI.pageHead('Logistics & Shipping', 'Track deliveries, post updates and manage carriers',
      Auth.can('manage-carriers') && s.tab === 'carriers' ? '<button class="btn primary" id="car-add"><i class="fa-solid fa-plus"></i>Add carrier</button>' : '') + `
      <div class="grid g-4" style="margin-bottom:18px">
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-truck-fast"></i>In transit</span><span class="k-value">${all.filter(x => x.status === 'In Progress').length}</span><span class="k-sub">${all.filter(x => x.status === 'Pending').length} waiting for pickup</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-triangle-exclamation"></i>Delayed</span><span class="k-value">${all.filter(x => x.status === 'Delayed').length}</span><span class="k-sub">past their ETA</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-stopwatch"></i>On-time delivery</span><span class="k-value">${onTime}%</span><span class="k-sub">of ${done.length} delivered</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-indian-rupee-sign"></i>Freight this month</span><span class="k-value">${rupeesShort(monthCost)}</span><span class="k-sub">${all.filter(x => monthKey(x.ship_date) === monthKey(todayStr())).length} shipments</span></div>
      </div>
      ${UI.tabs([['shipments', 'Shipments', all.length], ['carriers', 'Carriers', Store.all('carriers').length]], s.tab)}
      <div id="log-body"></div>`;
    $$('.tabs button', view).forEach(b => b.onclick = () => { s.tab = b.dataset.tab; App.render(); });
    if ($('#car-add')) $('#car-add').onclick = () => this.carrierForm();
    if (s.tab === 'shipments') this.renderShipments($('#log-body', view)); else this.renderCarriers($('#log-body', view));
  },

  renderShipments(box) {
    const s = this.state;
    const st = { sort: s.sort, dir: s.sdir };
    const q = s.q.toLowerCase();
    const list = Store.all('shipments').filter(x =>
      (!q || [x.id, x.tracking, x.origin, x.destination, x.order_id, x.po_id].join(' ').toLowerCase().includes(q)) &&
      (!s.dir || x.direction === s.dir) && (!s.status || x.status === s.status));
    const cols = [
      { key: 'id', label: 'Shipment', main: true, cell: x => `<span class="code"><b>${x.id}</b></span> ${pill(x.direction === 'Inbound' ? 'In' : 'Out', x.direction === 'Inbound' ? 'violet' : 'blue')}<small class="code">${esc(x.tracking)}</small>` },
      { key: 'route', label: 'Route', sort: x => x.destination, cell: x => `${esc(x.origin)} <i class="fa-solid fa-arrow-right-long small muted"></i> ${esc(x.destination)}` },
      { key: 'carrier', label: 'Carrier', sort: x => SC.carrier(x.carrier_id)?.name, cls: 'hide-sm', cell: x => esc(SC.carrier(x.carrier_id)?.name || '-') },
      { key: 'ship_date', label: 'Shipped', cell: x => fmtShort(x.ship_date) },
      { key: 'eta', label: 'ETA', cell: x => x.status === 'Completed' ? `<span class="muted">${fmtShort(x.delivered_date)}</span>` : fmtShort(x.eta) },
      { key: 'progress', label: 'Progress', sort: x => this.progress(x), cell: x => meter(this.progress(x), 100, x.status === 'Delayed' ? 'red' : x.status === 'Completed' ? 'green' : '') },
      { key: 'status', label: 'Status', cell: x => statusBadge(x.status) }
    ];
    box.innerHTML = `<div class="card"><div class="toolbar">
        <label class="search"><i class="fa-solid fa-magnifying-glass"></i><input id="shp-q" placeholder="Tracking no., shipment, city, order" value="${esc(s.q)}" aria-label="Search shipments"></label>
        <div class="seg" role="group" aria-label="Direction">${[['', 'All'], ['Outbound', 'Outbound'], ['Inbound', 'Inbound']].map(([v, l]) => `<button class="${s.dir === v ? 'active' : ''}" data-dir="${v}">${l}</button>`).join('')}</div>
        <select id="shp-status" aria-label="Status"><option value="">All statuses</option>${options(STATUSES, s.status)}</select>
        <span class="spacer"></span><button class="btn sm" id="shp-csv"><i class="fa-solid fa-download"></i>CSV</button></div>
      ${UI.table('shp-table', cols, list, st, { onRow: true, empty: emptyState('fa-truck', 'No shipments found') })}
      <div class="table-foot"><span>${list.length} shipments · freight ${rupees(sum(list, x => x.cost))}</span></div></div>`;
    UI.bindTable(box, 'shp-table', st, () => { s.sort = st.sort; s.sdir = st.dir; App.render(); }, id => this.openShipment(id));
    $('#shp-q').oninput = debounce(e => { s.q = e.target.value; App.render(); }, 150);
    $$('[data-dir]', box).forEach(b => b.onclick = () => { s.dir = b.dataset.dir; App.render(); });
    $('#shp-status').onchange = e => { s.status = e.target.value; App.render(); };
    $('#shp-csv').onclick = () => exportCSV('shipments', list, [
      { label: 'Shipment', value: 'id' }, { label: 'Direction', value: 'direction' }, { label: 'Tracking', value: 'tracking' },
      { label: 'Carrier', value: x => SC.carrier(x.carrier_id)?.name }, { label: 'From', value: 'origin' }, { label: 'To', value: 'destination' },
      { label: 'Order / PO', value: x => x.order_id || x.po_id }, { label: 'Shipped', value: 'ship_date' }, { label: 'ETA', value: 'eta' },
      { label: 'Delivered', value: 'delivered_date' }, { label: 'Status', value: 'status' }, { label: 'Weight kg', value: 'weight_kg' }, { label: 'Cost (INR)', value: 'cost' }
    ]);
  },

  openShipment(id) {
    UI.openDrawer(() => {
      const x = Store.get('shipments', id);
      if (!x) return null;
      const c = SC.carrier(x.carrier_id);
      const prog = this.progress(x);
      const ref = x.order_id ? Store.get('orders', x.order_id) : x.po_id ? Store.get('purchaseOrders', x.po_id) : null;
      const can = Auth.can('manage-shipments');
      const cps = x.checkpoints.slice().sort((a, b) => b.at.localeCompare(a.at));
      const open = x.status !== 'Completed';
      return {
        kicker: `${x.id} · ${x.direction}`, title: `${x.origin} → ${x.destination}`,
        body: `
          <div><div class="route"><span>${esc(x.origin)}</span><i class="fa-solid fa-arrow-right-long"></i><span>${esc(x.destination)}</span><span style="margin-left:auto">${statusBadge(x.status)}</span></div>
            <div class="route-line ${x.status === 'Delayed' ? 'late' : ''}"><span style="width:${prog}%"></span><em style="left:${Math.max(4, Math.min(96, prog))}%"><i class="fa-solid fa-truck"></i></em></div>
            <p class="small muted">${x.status === 'Completed' ? `Delivered ${fmtDate(x.delivered_date)}` : x.status === 'Pending' ? 'Waiting for pickup' : `${prog}% of the way · ETA ${fmtDate(x.eta)}`}</p></div>
          ${can && open ? `<div class="d-actions">
            ${x.status === 'Pending' ? '<button class="btn primary sm" data-a="pickup"><i class="fa-solid fa-truck-ramp-box"></i>Picked up</button>' : ''}
            <button class="btn ${x.status === 'Pending' ? '' : 'primary'} sm" data-a="update"><i class="fa-solid fa-location-dot"></i>Add tracking update</button>
            <button class="btn success sm" data-a="deliver"><i class="fa-solid fa-circle-check"></i>Mark delivered</button>
            ${x.status !== 'Delayed' ? '<button class="btn sm ghost" data-a="delay"><i class="fa-solid fa-triangle-exclamation"></i>Report delay</button>' : ''}
          </div>` : ''}
          <div class="d-section"><h4>Details</h4>${UI.facts([
            ['Tracking no.', `<span class="code">${esc(x.tracking)}</span>`], ['Carrier', `${esc(c?.name || '-')} <span class="small muted">${esc(c?.mode || '')}</span>`],
            ['Shipped', fmtDate(x.ship_date)], ['ETA', fmtDate(x.eta)],
            ['Weight', `${x.weight_kg} kg`], ['Freight cost', rupees(x.cost)],
            x.order_id ? ['Customer order', `<a class="code" href="#orders?id=${x.order_id}">${x.order_id}</a>${ref ? ' · ' + esc(ref.customer) : ''}`] : null,
            x.po_id ? ['Purchase order', `<a class="code" href="#procurement?id=${x.po_id}">${x.po_id}</a>${ref ? ' · ' + esc(SC.sName(ref.supplier_id)) : ''}`] : null,
            c ? ['Carrier helpline', esc(c.contact)] : null
          ])}</div>
          <div class="d-section"><h4>Tracking history</h4><ul class="timeline">
            ${open ? `<li class="future"><b>${esc(x.destination)}</b> - expected ${fmtDate(x.eta)}<small>Estimated</small></li>` : ''}
            ${cps.map(cp => `<li class="${/delay|held|breakdown|rain|late/i.test(cp.note) ? 'warn' : ''}"><b>${esc(cp.place)}</b> - ${esc(cp.note)}<small>${new Date(cp.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small></li>`).join('')}
          </ul></div>`,
        bind: root => $$('[data-a]', root).forEach(b => b.onclick = () => this.action(x, b.dataset.a))
      };
    });
  },

  action(x, a) {
    const me = Auth.user();
    if (a === 'pickup') {
      Store.put('shipments', { ...x, status: 'In Progress', ship_date: todayStr(), checkpoints: [...x.checkpoints, { at: new Date().toISOString(), place: x.origin, note: 'Picked up by ' + (SC.carrier(x.carrier_id)?.name || 'carrier') }] });
      Store.log(`${me.name} confirmed pickup of ${x.id}`, 'fa-truck-ramp-box');
      toast('Marked as picked up');
    }
    if (a === 'deliver') this.markDelivered(x);
    if (a === 'update' || a === 'delay') {
      const delay = a === 'delay';
      const stops = SeedData.via(x.origin, x.destination);
      openModal({
        title: delay ? `Report delay - ${x.id}` : `Tracking update - ${x.id}`,
        body: `<form id="cp-form" novalidate><div class="form-grid">
          <label>Current location<input name="place" list="stop-list" required placeholder="City or hub"><datalist id="stop-list">${stops.map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>
          <label>${delay ? 'New ETA' : 'ETA'}<input type="date" name="eta" value="${esc(delay ? addDays(x.eta < todayStr() ? todayStr() : x.eta, 2) : x.eta)}"></label>
          <label class="full">${delay ? 'Reason for delay' : 'Note'}<input name="note" required placeholder="${delay ? 'e.g. vehicle breakdown near Krishnagiri' : 'e.g. reached sorting hub'}"></label>
        </div><p class="form-error" id="cp-error"></p>
        <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Post update</button></div></form>`,
        onOpen: root => $('#cp-form', root).onsubmit = e => {
          e.preventDefault();
          const f = formData(e.target);
          if (!f.place || !f.note) { $('#cp-error', root).textContent = 'Location and note are required.'; return; }
          const status = delay || f.eta < todayStr() ? 'Delayed' : x.status === 'Delayed' && f.eta >= todayStr() ? 'In Progress' : x.status === 'Pending' ? 'In Progress' : x.status;
          Store.put('shipments', { ...x, eta: f.eta, status, checkpoints: [...x.checkpoints, { at: new Date().toISOString(), place: f.place, note: delay ? 'Delayed - ' + f.note : f.note }] });
          if (x.order_id) { const o = Store.get('orders', x.order_id); if (o) Store.put('orders', { ...o, status: status === 'Delayed' ? 'Delayed' : 'In Progress' }); }
          if (x.po_id) { const p = Store.get('purchaseOrders', x.po_id); if (p) Store.put('purchaseOrders', { ...p, expected_date: f.eta, status: status === 'Delayed' ? 'Delayed' : 'In Progress' }); }
          Store.log(`${me.name}: ${x.id} ${delay ? 'delayed' : 'update'} at ${f.place} - ${f.note}`, delay ? 'fa-triangle-exclamation' : 'fa-location-dot');
          if (delay) Store.notify(`${x.id} to ${x.destination} is delayed: ${f.note}`, 'fa-truck', '#logistics?id=' + x.id);
          closeModal();
          toast(delay ? 'Delay reported' : 'Tracking updated');
        }
      });
    }
  },

  markDelivered(x) {
    // inbound shipments finish by receiving the PO (adds stock)
    if (x.direction === 'Inbound' && x.po_id) {
      const po = Store.get('purchaseOrders', x.po_id);
      if (po && po.status !== 'Completed') return Pages.procurement.receive(po);
    }
    const today = todayStr();
    Store.put('shipments', { ...x, status: 'Completed', delivered_date: today, checkpoints: [...x.checkpoints, { at: new Date().toISOString(), place: x.destination, note: 'Delivered' }] });
    if (x.order_id) {
      const o = Store.get('orders', x.order_id);
      if (o) Store.put('orders', { ...o, stage: 'Delivered', status: 'Completed' });
    }
    Store.log(`${Auth.user().name} confirmed delivery of ${x.id} to ${x.destination}${today > x.eta ? ` (${daysBetween(x.eta, today)} d late)` : ' on time'}`, 'fa-circle-check');
    toast('Delivery confirmed');
  },

  renderCarriers(box) {
    const s = this.state;
    const st = { sort: s.cSort, dir: s.cDir };
    const stats = {};
    Store.all('carriers').forEach(c => { stats[c.id] = this.carrierStats(c.id); });
    const cols = [
      { key: 'name', label: 'Carrier', main: true, cell: c => `<b>${esc(c.name)}</b><small>${esc(c.coverage)} · ${esc(c.contact)}</small>` },
      { key: 'mode', label: 'Mode', cell: c => pill(c.mode, c.mode === 'Air' ? 'violet' : c.mode === 'Rail' ? 'amber' : 'blue') },
      { key: 'rate_per_kg', label: 'Rate / kg', num: true, cell: c => rupees(c.rate_per_kg) },
      { key: 'rating', label: 'Rating', cell: c => stars(c.rating) },
      { key: 'count', label: 'Shipments', num: true, sort: c => stats[c.id].count, cell: c => `${stats[c.id].count} <span class="small muted">(${stats[c.id].active} active)</span>` },
      { key: 'ontime', label: 'On time', num: true, sort: c => stats[c.id].onTimePct ?? -1, cell: c => stats[c.id].onTimePct == null ? '-' : stats[c.id].onTimePct + '%' },
      { key: 'transit', label: 'Avg transit', num: true, sort: c => Number(stats[c.id].transit) || 99, cell: c => stats[c.id].transit ? stats[c.id].transit + ' d' : '-' },
      { key: 'x', label: '', sort: false, cell: c => Auth.can('manage-carriers') ? `<div class="row-actions"><button class="icon-btn" data-car="${c.id}" aria-label="Edit"><i class="fa-solid fa-pen"></i></button></div>` : '' }
    ];
    box.innerHTML = `<div class="card">${UI.table('car-table', cols, Store.all('carriers'), st)}
      <div class="table-foot"><span>On-time % and transit days are worked out from delivered shipments.</span></div></div>`;
    UI.bindTable(box, 'car-table', st, () => { s.cSort = st.sort; s.cDir = st.dir; App.render(); });
    $$('[data-car]', box).forEach(b => b.onclick = () => this.carrierForm(SC.carrier(b.dataset.car)));
  },

  carrierForm(c = null) {
    openModal({
      title: c ? 'Edit carrier' : 'Add carrier',
      body: `<form id="car-form" novalidate><div class="form-grid">
        <label class="full">Name *<input name="name" required value="${esc(c?.name || '')}"></label>
        <label>Mode<select name="mode">${options(['Road', 'Rail', 'Air', 'Sea'], c?.mode)}</select></label>
        <label>Tracking prefix<input name="code" maxlength="4" value="${esc(c?.code || '')}" placeholder="e.g. SWL" style="font-family:var(--mono)"></label>
        <label>Rate per kg (₹)<input type="number" min="0" name="rate_per_kg" value="${esc(c?.rate_per_kg ?? 15)}"></label>
        <label>Rating (1-5)<input type="number" min="1" max="5" step="0.1" name="rating" value="${esc(c?.rating ?? 4)}"></label>
        <label>Coverage<input name="coverage" value="${esc(c?.coverage || '')}"></label>
        <label>Helpline<input name="contact" value="${esc(c?.contact || '')}"></label>
      </div><p class="form-error" id="car-error"></p>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div></form>`,
      onOpen: root => $('#car-form', root).onsubmit = e => {
        e.preventDefault();
        const f = formData(e.target);
        if (!f.name) { $('#car-error', root).textContent = 'Name is required.'; return; }
        const rec = { ...(c || { id: nextCode(Store.all('carriers'), 'CAR', 0) }), ...f, code: (f.code || f.name.slice(0, 3)).toUpperCase(), rate_per_kg: Number(f.rate_per_kg) || 0, rating: Number(f.rating) || 4 };
        Store.put('carriers', rec);
        Store.log(`${Auth.user().name} ${c ? 'updated' : 'added'} carrier ${rec.name}`, 'fa-truck');
        closeModal();
        toast('Carrier saved');
      }
    });
  }
};
