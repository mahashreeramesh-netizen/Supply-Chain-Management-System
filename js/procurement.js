/* ==========================================================
   SupplyChainPro - procurement.js
   Procurement: purchase orders (create, send, receive goods),
   purchase requisitions (raise, approve, convert to PO) and a
   vendor comparison to pick the best supplier for an item.
   ========================================================== */

Pages.procurement = {
  title: 'Procurement',
  state: { tab: 'orders', q: '', status: '', supplier: '', sort: 'order_date', dir: -1, reqSort: 'created_at', reqDir: -1, compare: '' },

  render(view, params) {
    const s = this.state;
    const pos = Store.all('purchaseOrders');
    const reqs = Store.all('requisitions');
    const openValue = sum(pos.filter(p => p.status !== 'Completed' && p.status !== 'Planned'), p => p.total);
    const monthSpend = sum(pos.filter(p => monthKey(p.order_date) === monthKey(todayStr()) && p.status !== 'Planned'), p => p.total);

    view.innerHTML = UI.pageHead('Procurement', 'Purchase orders, requisitions and choosing the right vendor',
      `${Auth.can('raise-req') ? '<button class="btn" id="req-add"><i class="fa-solid fa-clipboard-list"></i>Raise requisition</button>' : ''}
       ${Auth.can('manage-po') ? '<button class="btn primary" id="po-add"><i class="fa-solid fa-plus"></i>New purchase order</button>' : ''}`) + `
      <div class="grid g-4" style="margin-bottom:18px">
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-file-invoice"></i>Open POs</span><span class="k-value">${pos.filter(p => p.status !== 'Completed').length}</span><span class="k-sub">${rupeesShort(openValue)} on order</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-triangle-exclamation"></i>Delayed</span><span class="k-value">${pos.filter(p => p.status === 'Delayed').length}</span><span class="k-sub">past expected date</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-clipboard-list"></i>Requisitions to review</span><span class="k-value">${reqs.filter(r => r.status === 'Pending').length}</span><span class="k-sub">${reqs.filter(r => r.status === 'Approved').length} approved, not ordered</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-indian-rupee-sign"></i>Spend this month</span><span class="k-value">${rupeesShort(monthSpend)}</span><span class="k-sub">sent + received POs</span></div>
      </div>
      ${UI.tabs([['orders', 'Purchase orders', pos.length], ['requisitions', 'Requisitions', reqs.filter(r => r.status === 'Pending' || r.status === 'Approved').length], ['compare', 'Vendor comparison']], s.tab)}
      <div id="proc-body"></div>`;

    $$('.tabs button', view).forEach(b => b.onclick = () => { s.tab = b.dataset.tab; App.render(); });
    if ($('#po-add')) $('#po-add').onclick = () => this.poForm();
    if ($('#req-add')) $('#req-add').onclick = () => this.reqForm();
    const body = $('#proc-body', view);
    if (s.tab === 'orders') this.renderOrders(body);
    else if (s.tab === 'requisitions') this.renderReqs(body);
    else this.renderCompare(body);
  },

  enter(params) {
    if (params.tab) this.state.tab = params.tab;
    if (params.id) this.state.tab = 'orders';
  },

  open(params) {
    if (params.id) this.openPO(params.id);
    if (params.new === 'po' && Auth.can('manage-po')) this.poForm(null, { supplier_id: params.supplier || '' });
  },

  /* ---------- purchase orders list ---------- */
  renderOrders(box) {
    const s = this.state;
    const list = Store.all('purchaseOrders').filter(p =>
      (!s.q || (p.id + ' ' + SC.sName(p.supplier_id) + ' ' + SC.itemsText(p.items)).toLowerCase().includes(s.q.toLowerCase())) &&
      (!s.status || p.status === s.status) && (!s.supplier || p.supplier_id === s.supplier));
    const cols = [
      { key: 'id', label: 'PO', main: true, cell: p => `<span class="code"><b>${p.id}</b></span><small>${esc(SC.sName(p.supplier_id))}</small>` },
      { key: 'items', label: 'Items', sort: p => p.items.length, cls: 'hide-sm', cell: p => `<span class="small">${esc(SC.itemsText(p.items).slice(0, 60))}${SC.itemsText(p.items).length > 60 ? '…' : ''}</span>` },
      { key: 'order_date', label: 'Ordered', cell: p => fmtShort(p.order_date) },
      { key: 'expected_date', label: 'Expected', cell: p => p.status === 'Completed' ? `<span class="muted">Got ${fmtShort(p.received_date)}</span>` : fmtShort(p.expected_date) },
      { key: 'warehouse_id', label: 'Deliver to', cell: p => esc(SC.whName(p.warehouse_id).split(' ')[0]) },
      { key: 'status', label: 'Status', cell: p => statusBadge(p.status) },
      { key: 'total', label: 'Total', num: true, cell: p => rupees(p.total) }
    ];
    box.innerHTML = `<div class="card">
      <div class="toolbar">
        <label class="search"><i class="fa-solid fa-magnifying-glass"></i><input id="po-q" placeholder="Search PO, supplier, item" value="${esc(s.q)}" aria-label="Search purchase orders"></label>
        <select id="po-status" aria-label="Status"><option value="">All statuses</option>${options(STATUSES, s.status)}</select>
        <select id="po-sup" aria-label="Supplier"><option value="">All suppliers</option>${options(Store.all('suppliers'), s.supplier, x => x.name, x => x.id)}</select>
        <span class="spacer"></span><button class="btn sm" id="po-csv"><i class="fa-solid fa-download"></i>CSV</button>
      </div>
      ${UI.table('po-table', cols, list, s, { onRow: true, empty: emptyState('fa-file-invoice', 'No purchase orders found') })}
      <div class="table-foot"><span>${list.length} purchase orders · ${rupees(sum(list, p => p.total))}</span></div></div>`;
    UI.bindTable(box, 'po-table', s, () => App.render(), id => this.openPO(id));
    $('#po-q').oninput = debounce(e => { s.q = e.target.value; App.render(); }, 150);
    $('#po-status').onchange = e => { s.status = e.target.value; App.render(); };
    $('#po-sup').onchange = e => { s.supplier = e.target.value; App.render(); };
    $('#po-csv').onclick = () => exportCSV('purchase-orders', list, [
      { label: 'PO', value: 'id' }, { label: 'Supplier', value: p => SC.sName(p.supplier_id) }, { label: 'Items', value: p => SC.itemsText(p.items) },
      { label: 'Order date', value: 'order_date' }, { label: 'Expected', value: 'expected_date' }, { label: 'Received', value: 'received_date' },
      { label: 'Warehouse', value: p => SC.whName(p.warehouse_id) }, { label: 'Status', value: 'status' }, { label: 'Total (INR)', value: 'total' }
    ]);
  },

  /* ---------- PO detail panel ---------- */
  openPO(id) {
    UI.openDrawer(() => {
      const p = Store.get('purchaseOrders', id);
      if (!p) return null;
      const sup = SC.supplier(p.supplier_id);
      const can = Auth.can('manage-po');
      const ship = Store.all('shipments').find(x => x.po_id === p.id);
      const leadActual = p.received_date ? daysBetween(p.order_date, p.received_date) : null;
      const late = p.received_date ? daysBetween(p.expected_date, p.received_date) : p.status !== 'Completed' ? daysBetween(p.expected_date, todayStr()) : 0;
      const steps = ['Planned', 'Pending', 'In Progress', 'Completed'];
      const at = p.status === 'Delayed' ? 2 : steps.indexOf(p.status);
      const actions = [];
      if (can && p.status === 'Planned') actions.push('<button class="btn primary sm" data-act="send"><i class="fa-solid fa-paper-plane"></i>Send to supplier</button>');
      if (can && p.status === 'Pending') actions.push('<button class="btn primary sm" data-act="confirm"><i class="fa-solid fa-truck-ramp-box"></i>Mark dispatched</button>');
      if (Auth.can('receive-po') && ['In Progress', 'Delayed', 'Pending'].includes(p.status)) actions.push('<button class="btn success sm" data-act="receive"><i class="fa-solid fa-box-open"></i>Receive goods</button>');
      if (can && ['In Progress', 'Delayed', 'Pending'].includes(p.status)) actions.push('<button class="btn sm" data-act="delay"><i class="fa-regular fa-calendar"></i>Change expected date</button>');
      if (can && ['Planned', 'Pending'].includes(p.status)) actions.push('<button class="btn sm" data-act="edit"><i class="fa-solid fa-pen"></i>Edit</button>');
      if (can && p.status !== 'Completed') actions.push('<button class="btn sm ghost" data-act="delete"><i class="fa-regular fa-trash-can"></i>Cancel PO</button>');
      return {
        kicker: p.id, title: sup ? sup.name : 'Purchase order',
        body: `
          <div class="stages">${['Planned', 'Sent', 'Dispatched', 'Received'].map((l, i) => `<div class="s ${i < at || p.status === 'Completed' ? 'done' : i === at ? 'now' : ''}"><i class="fa-solid fa-check"></i>${l}</div>`).join('')}</div>
          ${actions.length ? `<div class="d-actions">${actions.join('')}</div>` : ''}
          <div class="d-section"><h4>Order</h4>${UI.facts([
            ['Status', statusBadge(p.status)], ['Total', `<b>${rupees(p.total)}</b>`],
            ['Ordered on', fmtDate(p.order_date)], ['Expected', fmtDate(p.expected_date) + (p.status !== 'Completed' && late > 0 ? ' ' + pill(late + ' d late', 'red') : '')],
            ['Received', p.received_date ? fmtDate(p.received_date) + (late > 0 ? ' ' + pill(late + ' d late', 'amber') : ' ' + pill('On time', 'green')) : '-'],
            ['Actual lead time', leadActual == null ? '-' : leadActual + ' days'],
            ['Deliver to', esc(SC.whName(p.warehouse_id))], ['Created by', esc(SC.userName(p.created_by))],
            p.requisition_id ? ['From requisition', `<span class="code">${esc(p.requisition_id)}</span>`] : null,
            ship ? ['Inbound shipment', `<a class="code" href="#logistics?id=${ship.id}">${ship.id}</a>`] : null
          ])}</div>
          <div class="d-section"><h4>Items</h4><table class="mini-table"><tr><th>Product</th><th class="num">Qty</th><th class="num">Unit cost</th><th class="num">Amount</th></tr>
            ${p.items.map(l => `<tr><td>${esc(SC.pName(l.product_id))}</td><td class="num">${l.qty}</td><td class="num">${rupees(l.unit_cost)}</td><td class="num">${rupees(l.qty * l.unit_cost)}</td></tr>`).join('')}
            <tfoot><tr><td colspan="3">Total</td><td class="num">${rupees(p.total)}</td></tr></tfoot></table></div>
          ${p.notes ? `<div class="d-section"><h4>Notes</h4><p class="note-box">${esc(p.notes)}</p></div>` : ''}
          ${sup ? `<div class="d-section"><h4>Supplier</h4>${UI.facts([['Contact', esc(sup.contact_person)], ['Phone', esc(sup.contact)], ['Usual lead time', esc(sup.lead_time)], ['Rating', stars(sup.rating)]])}</div>` : ''}`,
        bind: root => $$('[data-act]', root).forEach(b => b.onclick = () => this.poAction(p, b.dataset.act))
      };
    });
  },

  async poAction(p, act) {
    const me = Auth.user();
    if (act === 'send') {
      Store.put('purchaseOrders', { ...p, status: 'Pending' });
      Store.log(`${me.name} sent ${p.id} to ${SC.sName(p.supplier_id)}`, 'fa-paper-plane');
      toast(`${p.id} sent to supplier`);
    }
    if (act === 'confirm') {
      Store.put('purchaseOrders', { ...p, status: 'In Progress' });
      // book an inbound shipment so it shows on the logistics page
      if (!Store.all('shipments').some(s => s.po_id === p.id)) {
        const sup = SC.supplier(p.supplier_id);
        const carrier = Store.all('carriers')[0];
        Store.put('shipments', {
          id: nextCode(Store.all('shipments'), 'SHP', 3000), direction: 'Inbound', order_id: '', po_id: p.id, carrier_id: carrier.id,
          tracking: carrier.code + Math.floor(1000000 + Math.random() * 8999999), origin: sup ? sup.city : '-', destination: SC.warehouse(p.warehouse_id)?.city || '-',
          ship_date: todayStr(), eta: p.expected_date, delivered_date: '', status: 'In Progress', weight_kg: 100, cost: 100 * carrier.rate_per_kg + 250,
          checkpoints: [{ at: new Date().toISOString(), place: sup ? sup.city : '-', note: 'Dispatched by supplier' }]
        });
      }
      Store.log(`${SC.sName(p.supplier_id)} dispatched ${p.id}`, 'fa-truck-ramp-box');
      toast(`${p.id} marked as dispatched`);
    }
    if (act === 'receive') this.receive(p);
    if (act === 'edit') this.poForm(p);
    if (act === 'delay') {
      openModal({
        title: `Change expected date - ${p.id}`,
        body: `<form id="delay-form" class="stack"><label>New expected date<input type="date" name="d" required value="${esc(p.expected_date)}"></label>
          <label>Reason<input name="why" placeholder="e.g. supplier short of stock"></label>
          <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div></form>`,
        onOpen: root => $('#delay-form', root).onsubmit = e => {
          e.preventDefault();
          const f = formData(e.target);
          const status = f.d < todayStr() ? 'Delayed' : p.status === 'Delayed' ? 'In Progress' : p.status;
          Store.put('purchaseOrders', { ...p, expected_date: f.d, status, notes: f.why ? (p.notes ? p.notes + '\n' : '') + `${fmtDate(todayStr())}: ${f.why}` : p.notes });
          const sh = Store.all('shipments').find(s => s.po_id === p.id);
          if (sh && sh.status !== 'Completed') Store.put('shipments', { ...sh, eta: f.d, status: status === 'Delayed' ? 'Delayed' : 'In Progress' });
          Store.log(`${me.name} moved ${p.id} expected date to ${fmtDate(f.d)}`, 'fa-calendar');
          closeModal();
          toast('Expected date updated');
        }
      });
    }
    if (act === 'delete') {
      if (!await askConfirm(`Cancel and delete ${p.id}?`, 'Cancel PO')) return;
      Store.all('shipments').filter(s => s.po_id === p.id).forEach(s => Store.remove('shipments', s.id, true));
      Store.remove('purchaseOrders', p.id);
      Store.log(`${me.name} cancelled ${p.id}`, 'fa-ban');
      UI.closeDrawer();
      toast(`${p.id} cancelled`);
    }
  },

  // goods received: stock goes up, movement is logged, PO completes
  receive(p) {
    openModal({
      title: `Receive goods - ${p.id}`,
      body: `<form id="recv-form">
        <p class="hint" style="margin-bottom:12px">Enter what actually arrived. Stock is added to the chosen warehouse.</p>
        <label style="margin-bottom:12px">Warehouse<select name="wh">${options(Store.all('warehouses'), p.warehouse_id, w => w.name, w => w.id)}</select></label>
        <table class="mini-table"><tr><th>Product</th><th class="num">Ordered</th><th class="num">Received</th></tr>
        ${p.items.map((l, i) => `<tr><td>${esc(SC.pName(l.product_id))}</td><td class="num">${l.qty}</td><td class="num"><input type="number" min="0" name="q${i}" value="${l.qty}" style="width:90px;text-align:right"></td></tr>`).join('')}</table>
        <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn success">Confirm receipt</button></div></form>`,
      onOpen: root => $('#recv-form', root).onsubmit = e => {
        e.preventDefault();
        const f = formData(e.target);
        const me = Auth.user();
        let units = 0;
        p.items.forEach((l, i) => {
          const q = Math.max(0, Math.round(Number(f['q' + i]) || 0));
          const prod = SC.product(l.product_id);
          if (!q || !prod) return;
          units += q;
          const by = { ...prod.stock_by_wh };
          by[f.wh] = (by[f.wh] || 0) + q;
          Store.put('products', { ...prod, stock_by_wh: by, unit_cost: l.unit_cost, updated_at: new Date().toISOString() }, true);
          Store.put('movements', { id: newId('MV'), product_id: prod.id, type: 'In', qty: q, warehouse_id: f.wh, to_wh: '', ref: p.id, note: 'Received against ' + p.id, at: new Date().toISOString(), user_id: me.id }, true);
        });
        const today = todayStr();
        Store.put('purchaseOrders', { ...p, status: 'Completed', received_date: today, warehouse_id: f.wh });
        const sh = Store.all('shipments').find(s => s.po_id === p.id);
        if (sh) Store.put('shipments', { ...sh, status: 'Completed', delivered_date: today, checkpoints: [...sh.checkpoints, { at: new Date().toISOString(), place: SC.whName(f.wh), note: 'Received at warehouse' }] });
        const lead = daysBetween(p.order_date, today);
        Store.log(`${me.name} received ${units} units against ${p.id} (${lead} day lead time)`, 'fa-box-open');
        Store.notify(`${p.id} from ${SC.sName(p.supplier_id)} received at ${SC.whName(f.wh)}`, 'fa-box-open', '#procurement?id=' + p.id);
        closeModal();
        toast(`Stock updated: +${units} units`);
      }
    });
  },

  /* ---------- PO form ---------- */
  poForm(p = null, preset = {}) {
    const supId = p?.supplier_id || preset.supplier_id || '';
    const sups = Store.all('suppliers').filter(s => s.status === 'Active' || s.id === supId);
    const lines = p ? p.items : preset.items || [];
    openModal({
      title: p ? `Edit ${p.id}` : 'New purchase order', wide: true,
      body: `<form id="po-form" novalidate>
        <div class="form-grid">
          <label>Supplier *<select name="supplier_id" required><option value="">Choose supplier</option>${options(sups, supId, s => `${s.name} (${s.category})`, s => s.id)}</select></label>
          <label>Deliver to<select name="warehouse_id">${options(Store.all('warehouses'), p?.warehouse_id || preset.warehouse_id || Store.settings().defaultWarehouse, w => w.name, w => w.id)}</select></label>
          <label>Order date<input type="date" name="order_date" value="${esc(p?.order_date || todayStr())}"></label>
          <label>Expected delivery<input type="date" name="expected_date" value="${esc(p?.expected_date || addDays(todayStr(), 5))}"></label>
          <div class="full">${UI.lineEditor(lines, 'unit_cost', Store.all('products'))}</div>
          <label class="full">Notes<textarea name="notes" rows="2" placeholder="Delivery instructions, quoted rates...">${esc(p?.notes || '')}</textarea></label>
        </div>
        <p class="hint" id="po-hint" style="margin-top:8px"></p>
        <p class="form-error" id="po-error"></p>
        <div class="form-actions">
          <button type="button" class="btn ghost" data-close>Cancel</button>
          <button type="submit" class="btn" data-status="Planned">Save as draft</button>
          <button type="submit" class="btn primary" data-status="Pending"><i class="fa-solid fa-paper-plane"></i>Save &amp; send</button>
        </div>
      </form>`,
      onOpen: root => {
        const getLines = UI.bindLineEditor(root, 'unit_cost', prod => prod.unit_cost);
        const form = $('#po-form', root);
        const supSel = form.supplier_id;
        const hint = () => {
          const s = SC.supplier(supSel.value);
          $('#po-hint', root).textContent = s ? `${s.name} usually delivers in ${s.lead_time}. Expected date set from the order date.` : '';
          if (s && !p) form.expected_date.value = addDays(form.order_date.value || todayStr(), s.lead_max);
        };
        supSel.onchange = hint;
        form.order_date.onchange = hint;
        if (supId && !p) hint();
        let status = 'Pending';
        $$('[data-status]', form).forEach(b => b.onclick = () => { status = b.dataset.status; });
        form.onsubmit = e => {
          e.preventDefault();
          const f = formData(form);
          const items = getLines();
          const err = !f.supplier_id ? 'Choose a supplier.' : !items.length ? 'Add at least one item with a quantity.' : f.expected_date < f.order_date ? 'Expected date cannot be before the order date.' : '';
          if (err) { $('#po-error', root).textContent = err; return; }
          const rec = {
            ...(p || { id: nextCode(Store.all('purchaseOrders'), 'PO', 1000), received_date: '', created_by: Auth.user().id, requisition_id: preset.requisition_id || '' }),
            supplier_id: f.supplier_id, warehouse_id: f.warehouse_id, order_date: f.order_date, expected_date: f.expected_date,
            items, total: sum(items, l => l.qty * l.unit_cost), notes: f.notes, status: p && p.status !== 'Planned' ? p.status : status
          };
          Store.put('purchaseOrders', rec);
          if (preset.requisition_id) {
            const r = Store.get('requisitions', preset.requisition_id);
            if (r) Store.put('requisitions', { ...r, status: 'Converted', po_id: rec.id });
          }
          Store.log(`${Auth.user().name} ${p ? 'updated' : 'created'} ${rec.id} for ${SC.sName(rec.supplier_id)} (${rupees(rec.total)})`, 'fa-file-invoice');
          closeModal();
          toast(p ? `${rec.id} updated` : `${rec.id} created${rec.status === 'Pending' ? ' and sent' : ' as draft'}`);
          this.state.tab = 'orders';
          if (location.hash.startsWith('#procurement')) { App.render(); this.openPO(rec.id); } else location.hash = '#procurement?id=' + rec.id;
        };
      }
    });
  },

  /* ---------- requisitions ---------- */
  renderReqs(box) {
    const s = this.state;
    const st = { sort: s.reqSort, dir: s.reqDir };
    const list = Store.all('requisitions');
    const tone = { Pending: 'amber', Approved: 'blue', Converted: 'green', Rejected: 'grey' };
    const cols = [
      { key: 'id', label: 'Request', main: true, cell: r => `<span class="code"><b>${r.id}</b></span><small>${esc(SC.pName(r.product_id))}</small>` },
      { key: 'qty', label: 'Qty', num: true },
      { key: 'warehouse_id', label: 'For', cell: r => esc(SC.whName(r.warehouse_id)) },
      { key: 'requested_by', label: 'Raised by', cell: r => `${esc(SC.userName(r.requested_by))}<br><span class="small muted">${timeAgo(r.created_at)}</span>` },
      { key: 'needed_by', label: 'Needed by', cell: r => fmtShort(r.needed_by) },
      { key: 'reason', label: 'Reason', cls: 'hide-sm', cell: r => `<span class="small">${esc(r.reason)}</span>` },
      { key: 'status', label: 'Status', cell: r => pill(r.status, tone[r.status]) + (r.po_id ? ` <a class="code small" href="#procurement?id=${r.po_id}">${r.po_id}</a>` : '') },
      { key: 'x', label: '', sort: false, cell: r => {
        if (!Auth.can('approve-req')) return '';
        if (r.status === 'Pending') return `<div class="row-actions"><button class="btn sm" data-req="approve" data-id="${r.id}">Approve</button><button class="icon-btn" data-req="reject" data-id="${r.id}" title="Reject" aria-label="Reject"><i class="fa-solid fa-xmark"></i></button></div>`;
        if (r.status === 'Approved') return `<div class="row-actions"><button class="btn sm primary" data-req="convert" data-id="${r.id}">Create PO</button></div>`;
        return '';
      } }
    ];
    box.innerHTML = `<div class="card">${UI.table('req-table', cols, list, st, { empty: emptyState('fa-clipboard-list', 'No requisitions') })}
      <div class="table-foot"><span>Warehouse staff raise requests, managers approve them and turn them into POs.</span></div></div>`;
    UI.bindTable(box, 'req-table', st, () => { s.reqSort = st.sort; s.reqDir = st.dir; App.render(); });
    $$('[data-req]', box).forEach(b => b.onclick = () => {
      const r = Store.get('requisitions', b.dataset.id);
      const me = Auth.user();
      if (b.dataset.req === 'approve') { Store.put('requisitions', { ...r, status: 'Approved' }); Store.log(`${me.name} approved ${r.id}`, 'fa-check'); toast(`${r.id} approved`); }
      if (b.dataset.req === 'reject') { Store.put('requisitions', { ...r, status: 'Rejected' }); Store.log(`${me.name} rejected ${r.id}`, 'fa-xmark'); toast(`${r.id} rejected`); }
      if (b.dataset.req === 'convert') {
        const prod = SC.product(r.product_id);
        this.poForm(null, { supplier_id: prod?.supplier_id, warehouse_id: r.warehouse_id, requisition_id: r.id, items: [{ product_id: r.product_id, qty: r.qty, unit_cost: prod?.unit_cost || 0 }] });
      }
    });
  },

  reqForm(preset = {}) {
    const prod = preset.product_id ? SC.product(preset.product_id) : null;
    openModal({
      title: 'Raise purchase requisition',
      body: `<form id="req-form" novalidate><div class="form-grid">
        <label class="full">Product *<select name="product_id" required><option value="">Choose a product</option>${options(Store.all('products'), preset.product_id, p => `${p.product_name} - ${SC.stock(p)} ${p.unit} in stock`, p => p.id)}</select></label>
        <label>Quantity *<input type="number" min="1" name="qty" required value="${esc(prod ? prod.reorder_qty : '')}"></label>
        <label>For warehouse<select name="warehouse_id">${options(Store.all('warehouses'), preset.warehouse_id || Store.settings().defaultWarehouse, w => w.name, w => w.id)}</select></label>
        <label>Needed by<input type="date" name="needed_by" value="${addDays(todayStr(), 7)}"></label>
        <label class="full">Reason<input name="reason" value="${esc(preset.reason || '')}" placeholder="e.g. below reorder level"></label>
      </div><p class="form-error" id="req-error"></p>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Submit request</button></div></form>`,
      onOpen: root => {
        const form = $('#req-form', root);
        form.product_id.onchange = () => { const p = SC.product(form.product_id.value); if (p && !form.qty.value) form.qty.value = p.reorder_qty; };
        form.onsubmit = e => {
          e.preventDefault();
          const f = formData(form);
          if (!f.product_id || !(Number(f.qty) > 0)) { $('#req-error', root).textContent = 'Choose a product and a quantity.'; return; }
          const r = { id: nextCode(Store.all('requisitions'), 'REQ', 500), product_id: f.product_id, qty: Number(f.qty), warehouse_id: f.warehouse_id, needed_by: f.needed_by, reason: f.reason || 'Restock', requested_by: Auth.user().id, status: Auth.can('approve-req') ? 'Approved' : 'Pending', created_at: new Date().toISOString(), po_id: '' };
          Store.put('requisitions', r);
          Store.log(`${Auth.user().name} raised ${r.id} (${SC.pName(r.product_id)} x ${r.qty})`, 'fa-clipboard-list');
          if (r.status === 'Pending') Store.notify(`${r.id} for ${SC.pName(r.product_id)} needs approval`, 'fa-clipboard-list', '#procurement?tab=requisitions');
          closeModal();
          toast(`${r.id} submitted${r.status === 'Approved' ? ' and approved' : ' for approval'}`);
          this.state.tab = 'requisitions';
          if (location.hash.startsWith('#procurement')) App.render(); else location.hash = '#procurement?tab=requisitions';
        };
      }
    });
  },

  /* ---------- vendor comparison ---------- */
  // a supplier's price for an item: their last PO price if they have one,
  // otherwise a quote estimated around our current cost
  quote(sup, prod) {
    const last = Store.where('purchaseOrders', p => p.supplier_id === sup.id).flatMap(p => p.items.filter(l => l.product_id === prod.id)).pop();
    if (last) return { price: last.unit_cost, from: 'last PO' };
    let h = 0;
    for (const ch of sup.id + prod.id) h = (h * 31 + ch.charCodeAt(0)) % 997;
    return { price: Math.round(prod.unit_cost * (0.9 + (h % 21) / 100)), from: 'quote' };
  },

  renderCompare(box) {
    const s = this.state;
    const products = Store.all('products');
    const prod = SC.product(s.compare) || products[0];
    s.compare = prod?.id || '';
    const sups = Store.all('suppliers').filter(x => x.category === prod.category && x.status !== 'Inactive');
    const rows = sups.map(x => {
      const q = this.quote(x, prod);
      const st = SC.supplierStats(x.id);
      return { x, q, st };
    });
    // simple weighted score: price 40%, rating 25%, on-time 20%, lead time 15%
    const minP = Math.min(...rows.map(r => r.q.price)), minL = Math.min(...rows.map(r => r.x.lead_max));
    rows.forEach(r => {
      r.score = Math.round(40 * minP / r.q.price + 25 * r.x.rating / 5 + 20 * (r.st.onTimePct ?? 70) / 100 + 15 * minL / r.x.lead_max - (r.x.status === 'On Hold' ? 15 : 0));
    });
    rows.sort((a, b) => b.score - a.score);
    box.innerHTML = `<div class="card"><div class="toolbar"><label style="display:flex;align-items:center;gap:10px;flex:1">Compare suppliers for
        <select id="cmp-prod" style="max-width:340px">${options(products, prod.id, p => `${p.product_name} (${p.category})`, p => p.id)}</select></label></div>
      <div class="card-body"><div class="compare">
        ${rows.map((r, i) => `<div class="compare-row ${i === 0 ? 'best' : ''}">
          <div><b>${esc(r.x.name)}</b>${i === 0 ? ' <span class="tag-best"><i class="fa-solid fa-award"></i> Best pick</span>' : ''}${r.x.status === 'On Hold' ? ' ' + pill('On hold', 'amber') : ''}<small>${esc(r.x.city)} · score ${r.score}/100</small></div>
          <div>${rupees(r.q.price)}<small>per ${esc(prod.unit)} (${r.q.from})</small></div>
          <div>${esc(r.x.lead_time)}<small>lead time</small></div>
          <div>${stars(r.x.rating)}<small>${r.x.rating.toFixed(1)} rating</small></div>
          <div>${r.st.onTimePct == null ? '-' : r.st.onTimePct + '%'}<small>on time</small></div>
          <div>${Auth.can('manage-po') ? `<button class="btn sm ${i === 0 ? 'primary' : ''}" data-buy="${r.x.id}" data-price="${r.q.price}">Create PO</button>` : ''}</div>
        </div>`).join('') || emptyState('fa-scale-balanced', 'No suppliers in this category')}
      </div><p class="hint" style="margin-top:12px">Score = price 40% + rating 25% + on-time record 20% + lead time 15%. Suppliers on hold lose 15 points.</p></div></div>`;
    $('#cmp-prod').onchange = e => { s.compare = e.target.value; App.render(); };
    $$('[data-buy]', box).forEach(b => b.onclick = () => this.poForm(null, { supplier_id: b.dataset.buy, items: [{ product_id: prod.id, qty: prod.reorder_qty, unit_cost: Number(b.dataset.price) }] }));
  }
};
