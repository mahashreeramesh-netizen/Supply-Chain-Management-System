/* ==========================================================
   SupplyChainPro - inventory.js
   Inventory Management: stock levels per warehouse, reorder
   alerts, stock adjustments and transfers, warehouses and the
   stock movement log.
   ========================================================== */

const PRODUCT_CATEGORIES = SUP_CATEGORIES;

Pages.inventory = {
  title: 'Inventory',
  state: { tab: 'stock', q: '', cat: '', wh: '', level: '', sort: 'product_name', dir: 1, mvType: '', mvSort: 'at', mvDir: -1 },

  enter(params) {
    if (params.tab) this.state.tab = params.tab;
    if (params.q != null) { this.state.q = params.q; this.state.tab = 'stock'; this.state.level = ''; }
  },
  open(params) {
    if (params.id) this.openProduct(params.id);
  },

  // stock in the selected warehouse (or all)
  qty(p) { return this.state.wh ? (p.stock_by_wh[this.state.wh] || 0) : SC.stock(p); },

  render(view) {
    const s = this.state;
    const products = Store.all('products');
    const value = sum(products, p => SC.stock(p) * p.unit_cost);
    const low = products.filter(p => SC.stockState(p) === 'Low stock').length;
    const out = products.filter(p => SC.stockState(p) === 'Out of stock').length;
    view.innerHTML = UI.pageHead('Inventory', 'Stock levels, warehouses and every movement in and out',
      `${Auth.can('move-stock') ? '<button class="btn" id="inv-transfer"><i class="fa-solid fa-right-left"></i>Transfer</button>' : ''}
       ${Auth.can('manage-products') ? '<button class="btn primary" id="inv-add"><i class="fa-solid fa-plus"></i>Add product</button>' : ''}`) + `
      <div class="grid g-4" style="margin-bottom:18px">
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-barcode"></i>Products (SKUs)</span><span class="k-value">${products.length}</span><span class="k-sub">${PRODUCT_CATEGORIES.length} categories</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-cubes"></i>Units in stock</span><span class="k-value">${num(sum(products, SC.stock))}</span><span class="k-sub">across ${Store.all('warehouses').length} warehouses</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-indian-rupee-sign"></i>Stock value</span><span class="k-value">${rupeesShort(value)}</span><span class="k-sub">at purchase cost</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-arrow-trend-down"></i>Need reordering</span><span class="k-value">${low + out}</span><span class="k-sub">${low} low · ${out} out of stock</span></div>
      </div>
      ${UI.tabs([['stock', 'Stock levels'], ['warehouses', 'Warehouses', Store.all('warehouses').length], ['movements', 'Movements']], s.tab)}
      <div id="inv-body"></div>`;
    $$('.tabs button', view).forEach(b => b.onclick = () => { s.tab = b.dataset.tab; App.render(); });
    if ($('#inv-add')) $('#inv-add').onclick = () => this.productForm();
    if ($('#inv-transfer')) $('#inv-transfer').onclick = () => this.move(null, 'Transfer');
    const box = $('#inv-body', view);
    if (s.tab === 'stock') this.renderStock(box);
    else if (s.tab === 'warehouses') this.renderWarehouses(box);
    else this.renderMovements(box);
  },

  renderStock(box) {
    const s = this.state;
    const q = s.q.toLowerCase();
    const list = Store.all('products').filter(p =>
      (!q || (p.product_name + ' ' + p.sku + ' ' + p.location).toLowerCase().includes(q)) &&
      (!s.cat || p.category === s.cat) &&
      (!s.level || SC.stockState(p) === s.level || (s.level === 'Reorder' && SC.stock(p) <= p.reorder_level)));
    const cols = [
      { key: 'product_name', label: 'Product', main: true, cell: p => `<b>${esc(p.product_name)}</b><small><span class="code">${esc(p.sku)}</span> · ${esc(p.category)}</small>` },
      { key: 'location', label: 'Bin', cls: 'hide-sm', cell: p => `<span class="code">${esc(p.location)}</span>` },
      { key: 'stock', label: s.wh ? 'Stock here' : 'Stock', num: true, sort: p => this.qty(p), cell: p => `<b>${num(this.qty(p))}</b> <span class="small muted">${esc(p.unit)}</span>` },
      { key: 'level', label: 'vs reorder level', sort: p => SC.stock(p) / (p.reorder_level || 1), cell: p => {
        const st = SC.stock(p);
        return `<span class="lvl">${meter(st, p.reorder_level * 4, st <= 0 ? 'red' : st <= p.reorder_level ? 'amber' : 'green')}<span class="small muted" title="Reorder level">${p.reorder_level}</span></span>`;
      } },
      { key: 'state', label: 'Status', sort: p => SC.stockState(p), cell: p => SC.stockBadge(p) },
      { key: 'value', label: 'Value', num: true, sort: p => this.qty(p) * p.unit_cost, cell: p => rupees(this.qty(p) * p.unit_cost) },
      { key: 'x', label: '', sort: false, cell: p => Auth.can('raise-req') && SC.stock(p) <= p.reorder_level ? `<div class="row-actions"><button class="btn sm" data-reorder="${p.id}">Reorder</button></div>` : '' }
    ];
    box.innerHTML = `<div class="card">
      <div class="toolbar">
        <label class="search"><i class="fa-solid fa-magnifying-glass"></i><input id="inv-q" placeholder="Search product, SKU or bin" value="${esc(s.q)}" aria-label="Search products"></label>
        <select id="inv-cat" aria-label="Category"><option value="">All categories</option>${options(PRODUCT_CATEGORIES, s.cat)}</select>
        <select id="inv-wh" aria-label="Warehouse"><option value="">All warehouses</option>${options(Store.all('warehouses'), s.wh, w => w.name, w => w.id)}</select>
        <div class="seg" role="group" aria-label="Stock level">${[['', 'All'], ['Reorder', 'Needs reorder'], ['Out of stock', 'Out']].map(([v, l]) => `<button class="${s.level === v ? 'active' : ''}" data-level="${v}">${l}</button>`).join('')}</div>
        <span class="spacer"></span><button class="btn sm" id="inv-csv"><i class="fa-solid fa-download"></i>CSV</button>
      </div>
      ${UI.table('inv-table', cols, list, s, { onRow: true, empty: emptyState('fa-box-open', 'No products match') })}
      <div class="table-foot"><span>${list.length} products · ${num(sum(list, p => this.qty(p)))} units · ${rupees(sum(list, p => this.qty(p) * p.unit_cost))}</span></div></div>`;
    UI.bindTable(box, 'inv-table', s, () => App.render(), id => this.openProduct(id));
    $('#inv-q').oninput = debounce(e => { s.q = e.target.value; App.render(); }, 150);
    $('#inv-cat').onchange = e => { s.cat = e.target.value; App.render(); };
    $('#inv-wh').onchange = e => { s.wh = e.target.value; App.render(); };
    $$('[data-level]', box).forEach(b => b.onclick = () => { s.level = b.dataset.level; App.render(); });
    $$('[data-reorder]', box).forEach(b => b.onclick = () => this.reorder(SC.product(b.dataset.reorder)));
    $('#inv-csv').onclick = () => exportCSV('inventory', list, [
      { label: 'ID', value: 'id' }, { label: 'Product', value: 'product_name' }, { label: 'SKU', value: 'sku' }, { label: 'Category', value: 'category' },
      ...Store.all('warehouses').map(w => ({ label: w.name, value: p => p.stock_by_wh[w.id] || 0 })),
      { label: 'Total stock', value: p => SC.stock(p) }, { label: 'Reorder level', value: 'reorder_level' }, { label: 'Location', value: 'location' },
      { label: 'Unit cost', value: 'unit_cost' }, { label: 'Status', value: p => SC.stockState(p) }
    ]);
  },

  reorder(p) {
    if (Auth.can('manage-po')) Pages.procurement.poForm(null, { supplier_id: p.supplier_id, items: [{ product_id: p.id, qty: p.reorder_qty, unit_cost: p.unit_cost }] });
    else Pages.procurement.reqForm({ product_id: p.id, reason: `${SC.stockState(p)} - ${SC.stock(p)} ${p.unit} left` });
  },

  openProduct(id) {
    UI.openDrawer(() => {
      const p = Store.get('products', id);
      if (!p) return null;
      const whs = Store.all('warehouses');
      const total = SC.stock(p);
      const mv = Store.where('movements', m => m.product_id === id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
      const sold90 = sum(Store.where('orders', o => o.order_date >= addDays(todayStr(), -90)).flatMap(o => o.items.filter(l => l.product_id === id)), l => l.qty);
      const perDay = sold90 / 90;
      const daysLeft = perDay ? Math.floor(total / perDay) : null;
      return {
        kicker: p.sku, title: p.product_name,
        body: `
          <div class="d-actions">
            ${Auth.can('raise-req') ? `<button class="btn primary sm" data-a="reorder"><i class="fa-solid fa-cart-flatbed"></i>Reorder</button>` : ''}
            ${Auth.can('move-stock') ? '<button class="btn sm" data-a="Adjust"><i class="fa-solid fa-scale-balanced"></i>Adjust stock</button><button class="btn sm" data-a="Transfer"><i class="fa-solid fa-right-left"></i>Transfer</button>' : ''}
            ${Auth.can('manage-products') ? '<button class="btn sm" data-a="edit"><i class="fa-solid fa-pen"></i>Edit</button><button class="btn sm ghost" data-a="delete"><i class="fa-regular fa-trash-can"></i>Delete</button>' : ''}
          </div>
          <div class="d-section"><h4>Stock</h4>${UI.facts([
            ['Total in stock', `<b>${num(total)} ${esc(p.unit)}</b> ${SC.stockBadge(p)}`], ['Reorder level / qty', `${p.reorder_level} / ${p.reorder_qty}`],
            ['Sold in last 90 days', `${num(sold90)} ${esc(p.unit)}`], ['Lasts about', daysLeft == null ? 'No recent sales' : `${daysLeft} days at this rate`],
            ['Bin location', `<span class="code">${esc(p.location)}</span>`], ['Stock value', rupees(total * p.unit_cost)]
          ])}</div>
          <div class="d-section"><h4>By warehouse</h4><div class="hbar">${whs.map(w => `<div class="hbar-row"><span class="lbl">${esc(w.name)}</span><span class="track"><span style="width:${total ? Math.round((p.stock_by_wh[w.id] || 0) / total * 100) : 0}%"></span></span><b>${num(p.stock_by_wh[w.id] || 0)}</b></div>`).join('')}</div></div>
          <div class="d-section"><h4>Pricing & supplier</h4>${UI.facts([
            ['Unit cost', rupees(p.unit_cost)], ['Selling price', rupees(p.price)],
            ['Margin', p.price ? Math.round((p.price - p.unit_cost) / p.price * 100) + '%' : '-'],
            ['Supplier', SC.supplier(p.supplier_id) ? `<a href="#suppliers?id=${p.supplier_id}">${esc(SC.sName(p.supplier_id))}</a>` : '-']
          ])}</div>
          <div class="d-section"><h4>Recent movements</h4>${mv.length ? `<table class="mini-table"><tr><th>When</th><th>Type</th><th>Where</th><th class="num">Qty</th></tr>${mv.map(m => `<tr><td>${fmtShort(m.at.slice(0, 10))}</td><td>${this.mvPill(m.type)}</td><td class="small">${esc(SC.whName(m.warehouse_id).split(' ')[0])}${m.to_wh ? ' → ' + esc(SC.whName(m.to_wh).split(' ')[0]) : ''}</td><td class="num">${m.type === 'Out' ? '-' : m.qty > 0 && m.type !== 'Transfer' ? '+' : ''}${m.qty}</td></tr>`).join('')}</table>` : '<p class="muted small">No movements yet</p>'}</div>`,
        bind: root => $$('[data-a]', root).forEach(b => b.onclick = async () => {
          const a = b.dataset.a;
          if (a === 'reorder') this.reorder(p);
          if (a === 'Adjust' || a === 'Transfer') this.move(p, a);
          if (a === 'edit') this.productForm(p);
          if (a === 'delete') {
            if (Store.all('orders').some(o => o.status !== 'Completed' && o.items.some(l => l.product_id === p.id))) return toast('This product is on an open order and cannot be deleted', 'error');
            if (!await askConfirm(`Delete ${p.product_name}?`)) return;
            Store.remove('products', p.id);
            Store.log(`${Auth.user().name} deleted product ${p.product_name}`, 'fa-trash-can');
            UI.closeDrawer();
            toast('Product deleted');
          }
        })
      };
    });
  },

  mvPill(type) {
    return pill(type, { In: 'green', Out: 'blue', Transfer: 'violet', Adjust: 'amber' }[type] || 'grey');
  },

  // stock adjustment (cycle count, damage) or transfer between warehouses
  move(p, type) {
    const whs = Store.all('warehouses');
    const products = Store.all('products');
    openModal({
      title: type === 'Transfer' ? 'Transfer stock' : 'Adjust stock',
      body: `<form id="mv-form" novalidate><div class="form-grid">
        <label class="full">Product<select name="product_id">${options(products, p?.id, x => `${x.product_name} (${x.sku})`, x => x.id)}</select></label>
        <label>${type === 'Transfer' ? 'From' : 'Warehouse'}<select name="wh">${options(whs, Store.settings().defaultWarehouse, w => w.name, w => w.id)}</select></label>
        ${type === 'Transfer' ? `<label>To<select name="to">${options(whs, whs[1]?.id, w => w.name, w => w.id)}</select></label>
          <label>Quantity to move<input type="number" min="1" name="qty" required></label>`
        : `<label>Change<select name="dir"><option value="-1">Remove (damaged / lost)</option><option value="1">Add (found / returned)</option></select></label>
          <label>Quantity<input type="number" min="1" name="qty" required></label>`}
        <label class="${type === 'Transfer' ? '' : ''}">Note<input name="note" placeholder="${type === 'Transfer' ? 'e.g. stock for Coimbatore orders' : 'e.g. cycle count difference'}"></label>
      </div><p class="hint" id="mv-hint" style="margin-top:8px"></p><p class="form-error" id="mv-error"></p>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">${type === 'Transfer' ? 'Move stock' : 'Save adjustment'}</button></div></form>`,
      onOpen: root => {
        const form = $('#mv-form', root);
        const hint = () => {
          const x = SC.product(form.product_id.value);
          $('#mv-hint', root).textContent = x ? `Available at ${SC.whName(form.wh.value)}: ${x.stock_by_wh[form.wh.value] || 0} ${x.unit}` : '';
        };
        form.product_id.onchange = hint; form.wh.onchange = hint; hint();
        form.onsubmit = e => {
          e.preventDefault();
          const f = formData(form);
          const x = SC.product(f.product_id);
          const qty = Math.round(Number(f.qty) || 0);
          const have = x.stock_by_wh[f.wh] || 0;
          const sign = type === 'Transfer' ? -1 : Number(f.dir);
          const err = qty <= 0 ? 'Enter a quantity.' : type === 'Transfer' && f.wh === f.to ? 'Pick two different warehouses.' : sign < 0 && qty > have ? `Only ${have} ${x.unit} available there.` : '';
          if (err) { $('#mv-error', root).textContent = err; return; }
          const by = { ...x.stock_by_wh };
          by[f.wh] = have + sign * qty;
          if (type === 'Transfer') by[f.to] = (by[f.to] || 0) + qty;
          Store.put('products', { ...x, stock_by_wh: by, updated_at: new Date().toISOString() });
          Store.put('movements', { id: newId('MV'), product_id: x.id, type, qty: type === 'Transfer' ? qty : sign * qty, warehouse_id: f.wh, to_wh: type === 'Transfer' ? f.to : '', ref: type === 'Transfer' ? 'TR' : 'ADJ', note: f.note, at: new Date().toISOString(), user_id: Auth.user().id });
          Store.log(type === 'Transfer' ? `${Auth.user().name} moved ${qty} ${x.product_name} from ${SC.whName(f.wh)} to ${SC.whName(f.to)}` : `${Auth.user().name} adjusted ${x.product_name} by ${sign * qty} at ${SC.whName(f.wh)}`, type === 'Transfer' ? 'fa-right-left' : 'fa-scale-balanced');
          const after = SC.stock({ stock_by_wh: by });
          if (after <= x.reorder_level && SC.stock(x) > x.reorder_level) Store.notify(`${x.product_name} dropped below its reorder level`, 'fa-arrow-trend-down', '#inventory?q=' + x.sku);
          closeModal();
          toast(type === 'Transfer' ? 'Stock transferred' : 'Stock adjusted');
        };
      }
    });
  },

  productForm(p = null) {
    const whs = Store.all('warehouses');
    openModal({
      title: p ? 'Edit product' : 'Add product', wide: true,
      body: `<form id="prod-form" novalidate><div class="form-grid">
        <label class="full">Product name *<input name="product_name" required value="${esc(p?.product_name || '')}"></label>
        <label>SKU *<input name="sku" required value="${esc(p?.sku || '')}" placeholder="e.g. ELEC-007" style="font-family:var(--mono)"></label>
        <label>Category<select name="category">${options(PRODUCT_CATEGORIES, p?.category)}</select></label>
        <label>Supplier<select name="supplier_id">${options(Store.all('suppliers'), p?.supplier_id, s => s.name, s => s.id)}</select></label>
        <label>Unit<input name="unit" value="${esc(p?.unit || 'pcs')}"></label>
        <label>Unit cost (₹)<input type="number" min="0" name="unit_cost" value="${esc(p?.unit_cost ?? '')}"></label>
        <label>Selling price (₹)<input type="number" min="0" name="price" value="${esc(p?.price ?? '')}"></label>
        <label>Reorder level<input type="number" min="0" name="reorder_level" value="${esc(p?.reorder_level ?? 20)}"></label>
        <label>Reorder quantity<input type="number" min="1" name="reorder_qty" value="${esc(p?.reorder_qty ?? 100)}"></label>
        <label>Bin location<input name="location" value="${esc(p?.location || '')}" placeholder="e.g. A-R1-03"></label>
        ${p ? '' : whs.map(w => `<label>Opening stock - ${esc(w.name)}<input type="number" min="0" name="wh_${w.id}" value="0"></label>`).join('')}
      </div><p class="form-error" id="prod-error"></p>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">${p ? 'Save' : 'Add product'}</button></div></form>`,
      onOpen: root => $('#prod-form', root).onsubmit = e => {
        e.preventDefault();
        const f = formData(e.target);
        f.sku = f.sku.toUpperCase();
        const err = !f.product_name ? 'Product name is required.' : !f.sku ? 'SKU is required.' : Store.all('products').some(x => x.sku === f.sku && x.id !== p?.id) ? 'That SKU is already used.' : Number(f.price) < Number(f.unit_cost) ? 'Selling price is lower than cost - please check.' : '';
        if (err) { $('#prod-error', root).textContent = err; return; }
        const by = p ? p.stock_by_wh : Object.fromEntries(whs.map(w => [w.id, Math.max(0, Number(f['wh_' + w.id]) || 0)]));
        const rec = {
          ...(p || { id: nextCode(Store.all('products'), 'P', 0).replace(/-(\d)$/, '-0$1') }),
          product_name: f.product_name, sku: f.sku, category: f.category, supplier_id: f.supplier_id, unit: f.unit || 'pcs',
          unit_cost: Number(f.unit_cost) || 0, price: Number(f.price) || 0, reorder_level: Number(f.reorder_level) || 0, reorder_qty: Number(f.reorder_qty) || 1,
          location: f.location, stock_by_wh: by, updated_at: new Date().toISOString()
        };
        Store.put('products', rec);
        Store.log(`${Auth.user().name} ${p ? 'updated' : 'added'} product ${rec.product_name}`, 'fa-box');
        closeModal();
        toast(p ? 'Product updated' : 'Product added');
      }
    });
  },

  renderWarehouses(box) {
    const products = Store.all('products');
    box.innerHTML = `<div class="grid g-3">${Store.all('warehouses').map(w => {
      const units = sum(products, p => p.stock_by_wh[w.id] || 0);
      const used = pct(units, w.capacity);
      const skus = products.filter(p => (p.stock_by_wh[w.id] || 0) > 0).length;
      const value = sum(products, p => (p.stock_by_wh[w.id] || 0) * p.unit_cost);
      const openOut = Store.where('orders', o => o.warehouse_id === w.id && o.status !== 'Completed').length;
      return `<div class="card wh-card">
        <div class="wh-top"><div><h3>${esc(w.name)}</h3><p class="small muted">${esc(w.address)}, ${esc(w.city)}</p></div><span class="code">${esc(w.id)}</span></div>
        <div><div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px"><span class="muted">Space used</span><b>${used}%</b></div>
          <div class="cap-bar"><span style="width:${Math.min(100, used)}%;background:${used > 90 ? 'var(--red)' : used > 75 ? '#F59E0B' : 'var(--blue)'}"></span></div>
          <p class="small muted" style="margin-top:4px">${num(units)} of ${num(w.capacity)} units</p></div>
        <div class="wh-stats"><span><b>${skus}</b>SKUs</span><span><b>${rupeesShort(value)}</b>value</span><span><b>${openOut}</b>open orders</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px"><span><i class="fa-regular fa-user muted"></i> ${esc(w.manager)}</span>
          ${Auth.can('manage-products') ? `<button class="btn sm" data-wh="${w.id}">Edit</button>` : ''}</div>
      </div>`;
    }).join('')}
    ${Auth.can('manage-products') ? `<button class="card wh-card" id="wh-add" style="border-style:dashed;place-items:center;color:var(--muted);min-height:200px;background:none"><i class="fa-solid fa-plus" style="font-size:20px"></i>Add warehouse</button>` : ''}</div>`;
    $$('[data-wh]', box).forEach(b => b.onclick = () => this.whForm(Store.get('warehouses', b.dataset.wh)));
    if ($('#wh-add', box)) $('#wh-add', box).onclick = () => this.whForm();
  },

  whForm(w = null) {
    openModal({
      title: w ? 'Edit warehouse' : 'Add warehouse',
      body: `<form id="wh-form" novalidate><div class="form-grid">
        <label class="full">Name *<input name="name" required value="${esc(w?.name || '')}"></label>
        <label>City *<input name="city" required value="${esc(w?.city || '')}"></label>
        <label>Capacity (units)<input type="number" min="1" name="capacity" value="${esc(w?.capacity || 2000)}"></label>
        <label class="full">Address<input name="address" value="${esc(w?.address || '')}"></label>
        <label>Manager<input name="manager" value="${esc(w?.manager || '')}"></label>
        <label>Phone<input name="phone" value="${esc(w?.phone || '')}"></label>
      </div><p class="form-error" id="wh-error"></p>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div></form>`,
      onOpen: root => $('#wh-form', root).onsubmit = e => {
        e.preventDefault();
        const f = formData(e.target);
        if (!f.name || !f.city) { $('#wh-error', root).textContent = 'Name and city are required.'; return; }
        const id = w ? w.id : 'WH-' + String.fromCharCode(65 + Store.all('warehouses').length);
        Store.put('warehouses', { ...(w || {}), id, ...f, capacity: Number(f.capacity) || 1000 });
        Store.log(`${Auth.user().name} ${w ? 'updated' : 'added'} warehouse ${f.name}`, 'fa-warehouse');
        closeModal();
        toast('Warehouse saved');
      }
    });
  },

  renderMovements(box) {
    const s = this.state;
    const st = { sort: s.mvSort, dir: s.mvDir };
    const list = Store.all('movements').filter(m => !s.mvType || m.type === s.mvType);
    const cols = [
      { key: 'at', label: 'When', cell: m => `${fmtDate(m.at.slice(0, 10))}<br><span class="small muted">${new Date(m.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>` },
      { key: 'product', label: 'Product', main: true, sort: m => SC.pName(m.product_id), cell: m => `<b>${esc(SC.pName(m.product_id))}</b><small>${esc(m.note || '')}</small>` },
      { key: 'type', label: 'Type', cell: m => this.mvPill(m.type) },
      { key: 'warehouse_id', label: 'Warehouse', cell: m => esc(SC.whName(m.warehouse_id)) + (m.to_wh ? ` → ${esc(SC.whName(m.to_wh))}` : '') },
      { key: 'qty', label: 'Qty', num: true, cell: m => `<b>${m.type === 'Out' ? '-' + m.qty : (m.qty > 0 && m.type !== 'Transfer' ? '+' : '') + m.qty}</b>` },
      { key: 'ref', label: 'Ref', cell: m => `<span class="code">${esc(m.ref)}</span>` },
      { key: 'user_id', label: 'By', cls: 'hide-sm', cell: m => esc(SC.userName(m.user_id)) }
    ];
    box.innerHTML = `<div class="card"><div class="toolbar">
        <div class="seg" role="group" aria-label="Movement type">${[['', 'All'], ['In', 'Received'], ['Out', 'Dispatched'], ['Transfer', 'Transfers'], ['Adjust', 'Adjustments']].map(([v, l]) => `<button class="${s.mvType === v ? 'active' : ''}" data-mv="${v}">${l}</button>`).join('')}</div>
        <span class="spacer"></span><button class="btn sm" id="mv-csv"><i class="fa-solid fa-download"></i>CSV</button></div>
      ${UI.table('mv-table', cols, list, st, { empty: emptyState('fa-right-left', 'No movements') })}
      <div class="table-foot"><span>${list.length} movements</span></div></div>`;
    UI.bindTable(box, 'mv-table', st, () => { s.mvSort = st.sort; s.mvDir = st.dir; App.render(); });
    $$('[data-mv]', box).forEach(b => b.onclick = () => { s.mvType = b.dataset.mv; App.render(); });
    $('#mv-csv').onclick = () => exportCSV('stock-movements', list, [
      { label: 'Date', value: m => m.at.slice(0, 10) }, { label: 'Product', value: m => SC.pName(m.product_id) }, { label: 'Type', value: 'type' },
      { label: 'Warehouse', value: m => SC.whName(m.warehouse_id) }, { label: 'To', value: m => m.to_wh ? SC.whName(m.to_wh) : '' },
      { label: 'Qty', value: 'qty' }, { label: 'Reference', value: 'ref' }, { label: 'Note', value: 'note' }, { label: 'By', value: m => SC.userName(m.user_id) }
    ]);
  }
};
