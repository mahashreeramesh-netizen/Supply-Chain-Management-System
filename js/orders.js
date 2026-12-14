/* ==========================================================
   SupplyChainPro - orders.js
   Order Management: customer orders from received to delivered.
   Stages: Received -> Picked -> Packed -> Shipped -> Delivered.
   Shipping an order takes the stock out of the warehouse and
   books a shipment with a carrier.
   ========================================================== */

const ORDER_STAGES = ['Received', 'Picked', 'Packed', 'Shipped', 'Delivered'];
const CITIES = ['Chennai', 'Bengaluru', 'Coimbatore', 'Madurai', 'Trichy', 'Salem', 'Tiruppur', 'Hosur', 'Mysuru', 'Hyderabad', 'Kochi', 'Visakhapatnam', 'Pune', 'Mumbai'];

Pages.orders = {
  title: 'Orders',
  state: { q: '', status: '', priority: '', sort: 'order_date', dir: -1 },

  enter(params) { if (params.status) this.state.status = params.status; },
  open(params) {
    if (params.id) this.openOrder(params.id);
    if (params.new && Auth.can('manage-orders')) this.form();
  },

  stageBar(o) {
    const i = ORDER_STAGES.indexOf(o.stage);
    return `<span class="mini-stages ${o.status === 'Delayed' ? 'late' : ''}" title="${esc(o.stage)}">${ORDER_STAGES.map((_, k) => `<span class="${k <= i ? 'on' : ''}"></span>`).join('')}</span> <span class="small muted">${esc(o.stage)}</span>`;
  },

  render(view) {
    const s = this.state;
    const all = Store.all('orders');
    const today = todayStr();
    const list = all.filter(o =>
      (!s.q || (o.id + ' ' + o.customer + ' ' + o.city + ' ' + SC.itemsText(o.items)).toLowerCase().includes(s.q.toLowerCase())) &&
      (!s.status || o.status === s.status) && (!s.priority || o.priority === s.priority));
    const counts = groupCount(all, o => o.status);
    const toShip = all.filter(o => o.stage === 'Packed' || o.stage === 'Picked').length;
    const cols = [
      { key: 'id', label: 'Order', main: true, cell: o => `<span class="code"><b>${o.id}</b></span>${o.priority === 'High' ? ' ' + pill('High', 'red') : ''}<small>${esc(o.customer)} · ${esc(o.city)}</small>` },
      { key: 'order_date', label: 'Placed', cell: o => fmtShort(o.order_date) },
      { key: 'items', label: 'Items', cls: 'hide-sm', sort: o => o.items.length, cell: o => `<span class="small">${o.items.length} item${o.items.length > 1 ? 's' : ''} · ${sum(o.items, l => l.qty)} units</span>` },
      { key: 'stage', label: 'Fulfilment', sort: o => ORDER_STAGES.indexOf(o.stage), cell: o => this.stageBar(o) },
      { key: 'due_date', label: 'Due', cell: o => o.status !== 'Completed' && o.due_date < today ? `<span style="color:var(--red)">${fmtShort(o.due_date)}</span>` : fmtShort(o.due_date) },
      { key: 'status', label: 'Status', cell: o => statusBadge(o.status) },
      { key: 'total', label: 'Total', num: true, cell: o => rupees(o.total) }
    ];
    view.innerHTML = UI.pageHead('Orders', 'Customer orders and where each one is in fulfilment',
      `<button class="btn" id="so-csv"><i class="fa-solid fa-download"></i>Export</button>
       ${Auth.can('manage-orders') ? '<button class="btn primary" id="so-add"><i class="fa-solid fa-plus"></i>New order</button>' : ''}`) + `
      <div class="grid g-4" style="margin-bottom:18px">
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-inbox"></i>New (not started)</span><span class="k-value">${(counts.Pending || 0) + (counts.Planned || 0)}</span><span class="k-sub">${counts.Planned || 0} scheduled for later</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-box"></i>Ready to pack / ship</span><span class="k-value">${toShip}</span><span class="k-sub">picked or packed</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-triangle-exclamation"></i>Delayed</span><span class="k-value">${counts.Delayed || 0}</span><span class="k-sub">past due or late in transit</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-circle-check"></i>Fulfilment rate</span><span class="k-value">${pct(counts.Completed || 0, all.length)}%</span><span class="k-sub">${counts.Completed || 0} of ${all.length} delivered</span></div>
      </div>
      <div class="card">
        <div class="toolbar">
          <label class="search"><i class="fa-solid fa-magnifying-glass"></i><input id="so-q" placeholder="Search order, customer, city, item" value="${esc(s.q)}" aria-label="Search orders"></label>
          <div class="seg" role="group" aria-label="Status">${[['', 'All'], ...STATUSES.map(x => [x, x])].map(([v, l]) => `<button class="${s.status === v ? 'active' : ''}" data-st="${v}">${l}${v ? ` <span class="muted">${counts[v] || 0}</span>` : ''}</button>`).join('')}</div>
          <select id="so-pri" aria-label="Priority"><option value="">Any priority</option>${options(['High', 'Normal', 'Low'], s.priority)}</select>
        </div>
        ${UI.table('so-table', cols, list, s, { onRow: true, empty: emptyState('fa-cart-shopping', 'No orders found') })}
        <div class="table-foot"><span>${list.length} orders · ${rupees(sum(list, o => o.total))}</span></div>
      </div>`;
    UI.bindTable(view, 'so-table', s, () => App.render(), id => this.openOrder(id));
    $('#so-q').oninput = debounce(e => { s.q = e.target.value; App.render(); }, 150);
    $$('[data-st]', view).forEach(b => b.onclick = () => { s.status = b.dataset.st; App.render(); });
    $('#so-pri').onchange = e => { s.priority = e.target.value; App.render(); };
    if ($('#so-add')) $('#so-add').onclick = () => this.form();
    $('#so-csv').onclick = () => exportCSV('orders', list, [
      { label: 'Order', value: 'id' }, { label: 'Customer', value: 'customer' }, { label: 'City', value: 'city' }, { label: 'Items', value: o => SC.itemsText(o.items) },
      { label: 'Order date', value: 'order_date' }, { label: 'Due date', value: 'due_date' }, { label: 'Priority', value: 'priority' },
      { label: 'Stage', value: 'stage' }, { label: 'Status', value: 'status' }, { label: 'Warehouse', value: o => SC.whName(o.warehouse_id) }, { label: 'Total (INR)', value: 'total' }
    ]);
  },

  // can the warehouse cover the order? returns list of short items
  shortages(o, wh = o.warehouse_id) {
    return o.items.map(l => {
      const p = SC.product(l.product_id);
      const have = p ? (p.stock_by_wh[wh] || 0) : 0;
      return { l, p, have, short: Math.max(0, l.qty - have) };
    }).filter(x => x.short > 0);
  },

  openOrder(id) {
    UI.openDrawer(() => {
      const o = Store.get('orders', id);
      if (!o) return null;
      const i = ORDER_STAGES.indexOf(o.stage);
      const ship = o.shipment_id ? Store.get('shipments', o.shipment_id) : null;
      const short = o.stage === 'Shipped' || o.stage === 'Delivered' ? [] : this.shortages(o);
      const can = Auth.can('fulfil-orders');
      const next = { Received: ['pick', 'fa-hand', 'Start picking'], Picked: ['pack', 'fa-box', 'Mark packed'], Packed: ['ship', 'fa-truck-fast', 'Ship order'], Shipped: ['deliver', 'fa-circle-check', 'Mark delivered'] }[o.stage];
      return {
        kicker: o.id, title: o.customer,
        body: `
          <div class="stages">${ORDER_STAGES.map((l, k) => `<div class="s ${k < i || o.stage === 'Delivered' ? 'done' : k === i ? 'now' : ''}"><i class="fa-solid fa-check"></i>${l}</div>`).join('')}</div>
          ${short.length ? `<p class="note-box" style="border-color:var(--amber);color:var(--amber)"><i class="fa-solid fa-triangle-exclamation"></i> Not enough stock at ${esc(SC.whName(o.warehouse_id))}: ${short.map(x => `${esc(x.p ? x.p.product_name : '?')} (short ${x.short})`).join(', ')}</p>` : ''}
          <div class="d-actions">
            ${can && next ? `<button class="btn primary sm" data-a="${next[0]}"><i class="fa-solid ${next[1]}"></i>${next[2]}</button>` : ''}
            ${Auth.can('manage-orders') && ['Received', 'Picked'].includes(o.stage) ? '<button class="btn sm" data-a="edit"><i class="fa-solid fa-pen"></i>Edit</button>' : ''}
            ${Auth.can('manage-orders') && o.status !== 'Completed' && o.status !== 'Delayed' && ['Received', 'Picked', 'Packed'].includes(o.stage) ? '<button class="btn sm" data-a="hold"><i class="fa-regular fa-clock"></i>Flag delayed</button>' : ''}
            ${Auth.can('manage-orders') && ['Received', 'Picked', 'Packed'].includes(o.stage) ? '<button class="btn sm ghost" data-a="delete"><i class="fa-regular fa-trash-can"></i>Cancel order</button>' : ''}
          </div>
          <div class="d-section"><h4>Order</h4>${UI.facts([
            ['Status', statusBadge(o.status)], ['Total', `<b>${rupees(o.total)}</b>`],
            ['Placed', fmtDate(o.order_date)], ['Due', fmtDate(o.due_date)],
            ['Priority', pill(o.priority, o.priority === 'High' ? 'red' : o.priority === 'Low' ? 'grey' : 'blue')], ['Ships from', esc(SC.whName(o.warehouse_id))],
            ['Deliver to', esc(o.city)], ['Email', `<a href="mailto:${esc(o.customer_email)}">${esc(o.customer_email)}</a>`]
          ])}</div>
          <div class="d-section"><h4>Items</h4><table class="mini-table"><tr><th>Product</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr>
            ${o.items.map(l => `<tr><td>${esc(SC.pName(l.product_id))}</td><td class="num">${l.qty}</td><td class="num">${rupees(l.price)}</td><td class="num">${rupees(l.qty * l.price)}</td></tr>`).join('')}
            <tfoot><tr><td colspan="3">Total</td><td class="num">${rupees(o.total)}</td></tr></tfoot></table></div>
          ${ship ? `<div class="d-section"><h4>Shipment</h4>${UI.facts([
            ['Shipment', `<a class="code" href="#logistics?id=${ship.id}">${ship.id}</a>`], ['Carrier', esc(SC.carrier(ship.carrier_id)?.name || '-')],
            ['Tracking no.', `<span class="code">${esc(ship.tracking)}</span>`], ['ETA', fmtDate(ship.eta)],
            ['Status', statusBadge(ship.status)], ['Delivered', ship.delivered_date ? fmtDate(ship.delivered_date) : '-']
          ])}</div>` : ''}`,
        bind: root => $$('[data-a]', root).forEach(b => b.onclick = () => this.action(o, b.dataset.a))
      };
    });
  },

  async action(o, a) {
    const me = Auth.user();
    if (a === 'pick') {
      const short = this.shortages(o);
      if (short.length && !await askConfirm(`Some items are short at ${SC.whName(o.warehouse_id)}. Start picking anyway? You can still ship from another warehouse.`, 'Start picking', 'primary')) return;
      Store.put('orders', { ...o, stage: 'Picked', status: o.status === 'Delayed' ? 'Delayed' : 'In Progress' });
      Store.log(`${me.name} started picking ${o.id} for ${o.customer}`, 'fa-hand');
      toast(`${o.id} is being picked`);
    }
    if (a === 'pack') {
      Store.put('orders', { ...o, stage: 'Packed' });
      Store.log(`${me.name} packed ${o.id}`, 'fa-box');
      toast(`${o.id} packed and ready to ship`);
    }
    if (a === 'ship') this.ship(o);
    if (a === 'deliver') {
      const sh = o.shipment_id ? Store.get('shipments', o.shipment_id) : null;
      if (sh) Pages.logistics.markDelivered(sh);
      else { Store.put('orders', { ...o, stage: 'Delivered', status: 'Completed' }); toast(`${o.id} delivered`); }
    }
    if (a === 'hold') {
      Store.put('orders', { ...o, status: 'Delayed' });
      Store.log(`${me.name} flagged ${o.id} as delayed`, 'fa-triangle-exclamation');
      toast(`${o.id} marked as delayed`);
    }
    if (a === 'edit') this.form(o);
    if (a === 'delete') {
      if (!await askConfirm(`Cancel ${o.id} for ${o.customer}?`, 'Cancel order')) return;
      Store.remove('orders', o.id);
      Store.log(`${me.name} cancelled order ${o.id}`, 'fa-ban');
      UI.closeDrawer();
      toast('Order cancelled');
    }
  },

  // ship: choose carrier + warehouse, stock goes out, shipment is booked
  ship(o) {
    const carriers = Store.all('carriers');
    const whs = Store.all('warehouses');
    openModal({
      title: `Ship ${o.id}`,
      body: `<form id="ship-form" novalidate><div class="form-grid">
        <label>Ship from<select name="wh">${options(whs, o.warehouse_id, w => w.name, w => w.id)}</select></label>
        <label>Carrier<select name="carrier_id">${options(carriers, carriers[0].id, c => `${c.name} (${c.mode}, ₹${c.rate_per_kg}/kg)`, c => c.id)}</select></label>
        <label>Weight (kg)<input type="number" min="1" name="weight" value="${Math.max(5, sum(o.items, l => l.qty) * 2)}"></label>
        <label>Expected delivery<input type="date" name="eta" value="${addDays(todayStr(), 3)}"></label>
      </div><p class="hint" id="ship-hint" style="margin-top:10px"></p><p class="form-error" id="ship-error"></p>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary"><i class="fa-solid fa-truck-fast"></i>Book &amp; ship</button></div></form>`,
      onOpen: root => {
        const form = $('#ship-form', root);
        const hint = () => {
          const c = SC.carrier(form.carrier_id.value);
          const short = this.shortages(o, form.wh.value);
          $('#ship-hint', root).innerHTML = `Freight about <b>${rupees(Number(form.weight.value) * c.rate_per_kg + 250)}</b>. ` +
            (short.length ? `<span style="color:var(--red)">Short at this warehouse: ${short.map(x => esc(x.p?.product_name || '') + ' (' + x.short + ')').join(', ')}</span>` : 'All items are in stock here.');
        };
        ['wh', 'carrier_id', 'weight'].forEach(n => form[n].addEventListener('input', hint));
        hint();
        form.onsubmit = e => {
          e.preventDefault();
          const f = formData(form);
          if (this.shortages(o, f.wh).length) { $('#ship-error', root).textContent = 'Not enough stock in that warehouse. Transfer stock or pick another warehouse.'; return; }
          const me = Auth.user();
          const c = SC.carrier(f.carrier_id);
          const w = SC.warehouse(f.wh);
          o.items.forEach(l => {
            const p = SC.product(l.product_id);
            Store.put('products', { ...p, stock_by_wh: { ...p.stock_by_wh, [f.wh]: (p.stock_by_wh[f.wh] || 0) - l.qty }, updated_at: new Date().toISOString() }, true);
            Store.put('movements', { id: newId('MV'), product_id: p.id, type: 'Out', qty: l.qty, warehouse_id: f.wh, to_wh: '', ref: o.id, note: 'Dispatched for ' + o.id, at: new Date().toISOString(), user_id: me.id }, true);
          });
          const sh = {
            id: nextCode(Store.all('shipments'), 'SHP', 3000), direction: 'Outbound', order_id: o.id, po_id: '', carrier_id: c.id,
            tracking: c.code + Math.floor(1000000 + Math.random() * 8999999), origin: w.city, destination: o.city,
            ship_date: todayStr(), eta: f.eta, delivered_date: '', status: 'In Progress', weight_kg: Number(f.weight) || 1,
            cost: Math.round((Number(f.weight) || 1) * c.rate_per_kg + 250),
            checkpoints: [{ at: new Date().toISOString(), place: w.city, note: `Picked up by ${c.name} from ${w.name}` }]
          };
          Store.put('shipments', sh);
          Store.put('orders', { ...o, stage: 'Shipped', status: 'In Progress', warehouse_id: f.wh, shipment_id: sh.id });
          Store.log(`${me.name} shipped ${o.id} to ${o.customer} via ${c.name} (${sh.tracking})`, 'fa-truck-fast');
          // warn if this dispatch pushed anything below its reorder level
          o.items.forEach(l => { const p = SC.product(l.product_id); if (p && SC.stock(p) <= p.reorder_level) Store.notify(`${p.product_name} is low after dispatching ${o.id}`, 'fa-arrow-trend-down', '#inventory?q=' + p.sku); });
          closeModal();
          toast(`Shipped - tracking ${sh.tracking}`);
        };
      }
    });
  },

  form(o = null) {
    const products = Store.all('products');
    openModal({
      title: o ? `Edit ${o.id}` : 'New customer order', wide: true,
      body: `<form id="so-form" novalidate><div class="form-grid">
        <label>Customer *<input name="customer" required list="cust-list" value="${esc(o?.customer || '')}" placeholder="Store or company name">
          <datalist id="cust-list">${[...new Set(Store.all('orders').map(x => x.customer))].map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
        <label>Email<input type="email" name="customer_email" value="${esc(o?.customer_email || '')}"></label>
        <label>Delivery city<input name="city" required list="city-list" value="${esc(o?.city || '')}"><datalist id="city-list">${CITIES.map(c => `<option value="${c}">`).join('')}</datalist></label>
        <label>Ship from<select name="warehouse_id">${options(Store.all('warehouses'), o?.warehouse_id || Store.settings().defaultWarehouse, w => w.name, w => w.id)}</select></label>
        <label>Priority<select name="priority">${options(['High', 'Normal', 'Low'], o?.priority || 'Normal')}</select></label>
        <label>Due date<input type="date" name="due_date" value="${esc(o?.due_date || addDays(todayStr(), 5))}"></label>
        <div class="full">${UI.lineEditor(o ? o.items : [], 'price', products)}</div>
        ${o ? '' : `<label class="check full"><input type="checkbox" name="planned"> Schedule for later (status <b>Planned</b> instead of Pending)</label>`}
      </div><p class="form-error" id="so-error"></p>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">${o ? 'Save changes' : 'Create order'}</button></div></form>`,
      onOpen: root => {
        const getLines = UI.bindLineEditor(root, 'price', p => p.price);
        const form = $('#so-form', root);
        // suggest the warehouse nearest to the customer
        form.city.onchange = () => {
          const c = form.city.value;
          form.warehouse_id.value = ['Bengaluru', 'Mysuru', 'Hosur', 'Hyderabad'].includes(c) ? 'WH-B' : ['Coimbatore', 'Tiruppur', 'Kochi'].includes(c) ? 'WH-C' : 'WH-A';
        };
        form.customer.onchange = () => {
          const prev = Store.all('orders').find(x => x.customer === form.customer.value);
          if (prev) { form.customer_email.value = prev.customer_email; form.city.value = prev.city; form.city.onchange(); }
        };
        form.onsubmit = e => {
          e.preventDefault();
          const f = formData(form);
          const items = getLines();
          const err = !f.customer ? 'Customer name is required.' : !f.city ? 'Delivery city is required.' : !items.length ? 'Add at least one item.' : f.customer_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.customer_email) ? 'Email does not look right.' : '';
          if (err) { $('#so-error', root).textContent = err; return; }
          const rec = {
            ...(o || { id: nextCode(Store.all('orders'), 'SO', 2000), order_date: todayStr(), stage: 'Received', status: f.planned ? 'Planned' : 'Pending', shipment_id: '', created_by: Auth.user().id }),
            customer: f.customer, customer_email: f.customer_email, city: f.city, warehouse_id: f.warehouse_id, priority: f.priority, due_date: f.due_date,
            items, total: sum(items, l => l.qty * l.price)
          };
          Store.put('orders', rec);
          Store.log(`${Auth.user().name} ${o ? 'updated' : 'created'} order ${rec.id} for ${rec.customer} (${rupees(rec.total)})`, 'fa-cart-shopping');
          if (!o) Store.notify(`New order ${rec.id} from ${rec.customer}`, 'fa-cart-shopping', '#orders?id=' + rec.id);
          closeModal();
          toast(o ? 'Order updated' : `Order ${rec.id} created`);
          if (location.hash.startsWith('#orders')) this.openOrder(rec.id); else location.hash = '#orders?id=' + rec.id;
        };
      }
    });
  }
};
