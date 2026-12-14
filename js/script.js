/* ==========================================================
   SupplyChainPro - script.js
   App shell: start-up, login screen, hash router, sidebar,
   top bar (search, alerts, theme, user menu), shared UI helpers
   (tables, drawer) and the Dashboard, Profile and Users pages.
   ========================================================== */

/* ---------------- shared UI helpers ---------------- */
const UI = {
  /* sortable table
     cols: [{ key, label, num, sort (fn or false), cell (fn -> html), cls }] */
  table(id, cols, rows, state, opts = {}) {
    const s = state.sort ? cols.find(c => c.key === state.sort) : null;
    if (s) {
      const val = typeof s.sort === 'function' ? s.sort : r => r[s.key];
      rows = rows.slice().sort((a, b) => {
        const x = val(a), y = val(b);
        return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'en', { numeric: true })) * state.dir;
      });
    }
    const head = cols.map(c => {
      const sortable = c.sort !== false && c.label;
      const icon = !sortable ? '' : state.sort === c.key ? (state.dir > 0 ? 'fa-sort-up' : 'fa-sort-down') : 'fa-sort';
      return `<th class="${c.num ? 'num' : ''} ${c.cls || ''}" ${sortable ? `data-sort="${c.key}"` : ''}>${esc(c.label || '')}${icon ? `<i class="fa-solid ${icon}"></i>` : ''}</th>`;
    }).join('');
    const body = rows.length ? rows.map(r => `<tr class="${opts.onRow ? 'clickable' : ''}" data-id="${esc(r.id)}">${cols.map(c =>
      `<td class="${c.num ? 'num' : ''} ${c.main ? 'main-cell' : ''} ${c.cls || ''}" data-label="${esc(c.label || '')}">${c.cell ? c.cell(r) : esc(r[c.key])}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${cols.length}">${opts.empty || emptyState('fa-inbox', 'Nothing here yet')}</td></tr>`;
    return `<div class="table-wrap"><table class="data stack-sm" id="${id}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  },

  bindTable(root, id, state, rerender, onRow) {
    const t = $('#' + id, root);
    if (!t) return;
    $$('th[data-sort]', t).forEach(th => th.onclick = () => {
      const k = th.dataset.sort;
      if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = 1; }
      rerender();
    });
    if (onRow) t.querySelector('tbody').addEventListener('click', e => {
      if (e.target.closest('button, a, input, select')) return;
      const tr = e.target.closest('tr[data-id]');
      if (tr) onRow(tr.dataset.id);
    });
  },

  /* right-hand detail panel. render() is called again when data changes */
  drawer: { render: null },
  openDrawer(render) {
    UI.drawer.render = render;
    $('#drawer').hidden = false;
    document.body.classList.add('no-scroll');
    UI.refreshDrawer();
  },
  refreshDrawer() {
    if (!UI.drawer.render || $('#drawer').hidden) return;
    const r = UI.drawer.render();
    if (!r) return UI.closeDrawer();
    $('#drawer-kicker').textContent = r.kicker || '';
    $('#drawer-title').textContent = r.title || '';
    $('#drawer-body').innerHTML = r.body;
    if (r.bind) r.bind($('#drawer-body'));
  },
  closeDrawer() {
    UI.drawer.render = null;
    $('#drawer').hidden = true;
    document.body.classList.remove('no-scroll');
  },

  facts(list) {
    return `<dl class="facts">${list.filter(Boolean).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  },

  pageHead(title, sub, actions = '') {
    return `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div><div class="page-actions">${actions}</div></div>`;
  },

  tabs(list, active) {
    return `<div class="tabs" role="tablist">${list.map(([k, label, count]) =>
      `<button class="${k === active ? 'active' : ''}" data-tab="${k}" role="tab">${esc(label)}${count != null ? `<span class="count">${count}</span>` : ''}</button>`).join('')}</div>`;
  },

  // items editor used by purchase orders and customer orders
  lineEditor(lines, priceKey, products) {
    const opts = sel => `<option value="">Choose a product</option>` + products.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.product_name)} (${esc(p.sku)})</option>`).join('');
    const rows = (lines.length ? lines : [{ product_id: '', qty: 1, [priceKey]: '' }]).map(l => `
      <div class="line-row">
        <select name="li-product" required>${opts(l.product_id)}</select>
        <input name="li-qty" type="number" min="1" value="${esc(l.qty)}" aria-label="Quantity">
        <input name="li-price" class="lr-cost" type="number" min="0" step="0.01" value="${esc(l[priceKey])}" aria-label="Price per unit">
        <button type="button" class="icon-btn" data-del-line aria-label="Remove line"><i class="fa-solid fa-xmark"></i></button>
      </div>`).join('');
    return `<div class="line-items"><div class="line-row head"><span>Product</span><span>Qty</span><span class="lr-cost">Price / unit (₹)</span><span></span></div>
      <div class="line-body">${rows}</div>
      <div class="line-foot"><button type="button" class="link-btn" data-add-line><i class="fa-solid fa-plus"></i> Add item</button><b class="line-total">₹0</b></div></div>`;
  },

  bindLineEditor(root, priceKey, defaultPrice) {
    const body = $('.line-body', root);
    const template = body.firstElementChild.cloneNode(true);
    const total = () => {
      let t = 0;
      $$('.line-row', body).forEach(r => { t += (Number($('[name=li-qty]', r).value) || 0) * (Number($('[name=li-price]', r).value) || 0); });
      $('.line-total', root).textContent = rupees(t);
    };
    body.addEventListener('change', e => {
      if (e.target.name === 'li-product') {
        const p = SC.product(e.target.value);
        const price = e.target.closest('.line-row').querySelector('[name=li-price]');
        if (p) price.value = defaultPrice(p);
      }
      total();
    });
    body.addEventListener('input', total);
    body.addEventListener('click', e => {
      if (!e.target.closest('[data-del-line]')) return;
      if ($$('.line-row', body).length > 1) e.target.closest('.line-row').remove();
      total();
    });
    $('[data-add-line]', root).onclick = () => {
      const row = template.cloneNode(true);
      row.querySelector('select').value = '';
      row.querySelector('[name=li-qty]').value = 1;
      row.querySelector('[name=li-price]').value = '';
      body.appendChild(row);
      total();
    };
    total();
    return () => $$('.line-row', body).map(r => ({
      product_id: $('[name=li-product]', r).value,
      qty: Math.round(Number($('[name=li-qty]', r).value) || 0),
      [priceKey]: Number($('[name=li-price]', r).value) || 0
    })).filter(l => l.product_id && l.qty > 0);
  }
};

/* ---------------- app ---------------- */
const App = (() => {
  const GROUPS = { dashboard: 'Overview', suppliers: 'Source', procurement: 'Source', inventory: 'Store', orders: 'Deliver', logistics: 'Deliver', reports: 'Insight', team: 'Admin', profile: 'Account' };
  let current = { page: '', params: {} };
  let renderTimer = null;

  function parseHash() {
    const raw = location.hash.slice(1) || 'dashboard';
    const [page, query] = raw.split('?');
    const params = {};
    new URLSearchParams(query || '').forEach((v, k) => { params[k] = v; });
    return { page: page || 'dashboard', params };
  }

  function go(hash) {
    if (location.hash === hash) route(); else location.hash = hash;
  }

  function route() {
    if (!Auth.user()) return showAuth();
    const { page, params } = parseHash();
    const def = Pages[page] && (!Pages[page].allowed || Pages[page].allowed()) ? page : 'dashboard';
    current = { page: def, params };
    $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.page === def));
    $('#page-title').textContent = Pages[def].title;
    $('#crumb-group').textContent = GROUPS[def] || '';
    document.title = `${Pages[def].title} - SupplyChainPro`;
    $('#app').classList.remove('menu-open');
    if (Pages[def].enter) Pages[def].enter(params);
    render();
    $('#view').scrollTop = 0;
    window.scrollTo(0, 0);
    if (Pages[def].open) Pages[def].open(params);
  }

  function render() {
    const view = $('#view');
    // keep the cursor where it was if the user is typing in a filter box
    const active = document.activeElement;
    const keep = active && active.id && view.contains(active) ? { id: active.id, pos: active.selectionStart } : null;
    Pages[current.page].render(view, current.params);
    if (keep) {
      const el = document.getElementById(keep.id);
      if (el) { el.focus(); try { if (keep.pos != null) el.setSelectionRange(keep.pos, keep.pos); } catch (e) {} }
    }
    updateChrome();
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => { if (Auth.user() && !$('#app').hidden) { render(); UI.refreshDrawer(); } }, 60);
  }

  /* --------- sidebar counters, bell, user --------- */
  function updateChrome() {
    const u = Auth.user();
    if (!u) return;
    $('#user-name').textContent = u.name;
    $('#user-role').textContent = u.role === 'Warehouse' ? 'Warehouse staff' : u.role;
    $('#user-avatar').textContent = initials(u.name);
    $$('[data-admin]').forEach(a => { a.hidden = u.role !== 'Admin'; });

    const set = (id, n) => { $('#' + id).textContent = n ? n : ''; };
    set('count-procurement', Store.where('requisitions', r => r.status === 'Pending').length);
    set('count-inventory', Store.all('products').filter(p => SC.stock(p) <= p.reorder_level).length);
    set('count-orders', Store.where('orders', o => o.status === 'Pending').length);
    set('count-logistics', Store.where('shipments', s => s.status === 'Delayed').length);

    const unread = Store.where('notifications', n => !n.read).length;
    const badge = $('#bell-count');
    badge.hidden = !unread;
    badge.textContent = unread > 9 ? '9+' : unread;
    if (!$('#bell-pop').hidden) renderBell();

    const sync = $('#sync-state');
    const cloud = Store.mode() === 'cloud';
    sync.className = 'sync ' + (cloud ? 'cloud' : 'local');
    sync.querySelector('span').textContent = cloud ? 'Live - synced to cloud' : 'Saved in this browser';
  }

  function renderBell() {
    const list = Store.all('notifications').slice().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
    $('#bell-pop').innerHTML = `<div class="pop-head">Notifications<button id="mark-read">Mark all read</button></div>
      <div class="pop-list">${list.length ? list.map(n => `<a class="pop-item ${n.read ? '' : 'unread'}" href="${esc(n.link || '#dashboard')}" data-n="${esc(n.id)}"><i class="fa-solid ${esc(n.icon || 'fa-bell')}"></i><span>${esc(n.text)}<small>${timeAgo(n.at)}</small></span></a>`).join('')
        : '<p class="muted" style="padding:18px">No notifications.</p>'}</div>`;
    $('#mark-read').onclick = () => Store.all('notifications').filter(n => !n.read).forEach(n => Store.put('notifications', { ...n, read: true }));
    $$('.pop-item', $('#bell-pop')).forEach(a => a.onclick = () => {
      const n = Store.get('notifications', a.dataset.n);
      if (n && !n.read) Store.put('notifications', { ...n, read: true });
      $('#bell-pop').hidden = true;
    });
  }

  /* --------- quick search (Ctrl + K) --------- */
  function openSearch() {
    $('#search').hidden = false;
    const input = $('#search-input');
    input.value = '';
    renderSearch('');
    setTimeout(() => input.focus(), 30);
  }
  function closeSearch() { $('#search').hidden = true; }
  function renderSearch(q) {
    q = q.trim().toLowerCase();
    const box = $('#search-results');
    if (!q) {
      box.innerHTML = `<p class="s-group">Jump to</p>` + [['#procurement?new=po', 'fa-file-circle-plus', 'New purchase order'], ['#orders?new=1', 'fa-cart-plus', 'New customer order'], ['#inventory', 'fa-boxes-stacked', 'Check stock levels'], ['#logistics', 'fa-truck-fast', 'Track a shipment'], ['#reports', 'fa-chart-line', 'Open reports']]
        .map(([h, i, t]) => `<a href="${h}"><i class="fa-solid ${i}"></i>${t}</a>`).join('');
      return;
    }
    const hit = (...vals) => vals.some(v => String(v || '').toLowerCase().includes(q));
    const groups = [
      ['Suppliers', Store.all('suppliers').filter(s => hit(s.name, s.id, s.city, s.category, s.contact_person)).slice(0, 4).map(s => [`#suppliers?id=${s.id}`, 'fa-handshake', s.name, s.category])],
      ['Products', Store.all('products').filter(p => hit(p.product_name, p.sku)).slice(0, 5).map(p => [`#inventory?id=${p.id}`, 'fa-box', `${p.product_name}`, `${p.sku} · ${SC.stock(p)} ${p.unit}`])],
      ['Purchase orders', Store.all('purchaseOrders').filter(p => hit(p.id, SC.sName(p.supplier_id))).slice(0, 4).map(p => [`#procurement?id=${p.id}`, 'fa-file-invoice', p.id + ' - ' + SC.sName(p.supplier_id), p.status])],
      ['Customer orders', Store.all('orders').filter(o => hit(o.id, o.customer, o.city)).slice(0, 4).map(o => [`#orders?id=${o.id}`, 'fa-cart-shopping', o.id + ' - ' + o.customer, o.status])],
      ['Shipments', Store.all('shipments').filter(s => hit(s.id, s.tracking, s.destination, s.order_id, s.po_id)).slice(0, 4).map(s => [`#logistics?id=${s.id}`, 'fa-truck', `${s.id} · ${s.tracking}`, `${s.origin} → ${s.destination}`])]
    ].filter(g => g[1].length);
    box.innerHTML = groups.length ? groups.map(([name, items]) => `<p class="s-group">${name}</p>` + items.map(([h, i, t, sub]) =>
      `<a href="${esc(h)}"><i class="fa-solid ${i}"></i>${esc(t)}<small>${esc(sub)}</small></a>`).join('')).join('')
      : `<p class="s-empty">Nothing found for "${esc(q)}"</p>`;
    const first = $('a', box);
    if (first) first.classList.add('sel');
  }

  /* --------- login screen --------- */
  function showAuth() {
    $('#app').hidden = true;
    $('#auth').hidden = false;
    UI.closeDrawer();
    closeModal();
  }
  function showApp() {
    $('#auth').hidden = true;
    $('#app').hidden = false;
    route();
  }

  function bindAuth() {
    $$('[data-auth-tab]').forEach(b => b.onclick = () => {
      $$('[data-auth-tab]').forEach(x => x.classList.toggle('active', x === b));
      $('#signin-form').hidden = b.dataset.authTab !== 'signin';
      $('#signup-form').hidden = b.dataset.authTab !== 'signup';
    });
    $('.pw-eye').onclick = () => {
      const i = $('#signin-form [name=password]');
      i.type = i.type === 'password' ? 'text' : 'password';
      $('.pw-eye i').className = i.type === 'password' ? 'fa-regular fa-eye' : 'fa-regular fa-eye-slash';
    };
    $$('[data-demo]').forEach(b => b.onclick = () => {
      const [email, pw] = b.dataset.demo.split('|');
      $('#signin-form [name=email]').value = email;
      $('#signin-form [name=password]').value = pw;
      $('#signin-form').requestSubmit();
    });
    $('#signin-form').onsubmit = async e => {
      e.preventDefault();
      const f = formData(e.target);
      try {
        const u = await Auth.login(f.email, f.password);
        e.target.reset();
        $('#signin-error').textContent = '';
        if (!location.hash || location.hash === '#') location.hash = '#dashboard';
        showApp();
        toast(`Welcome back, ${u.name.split(' ')[0]}`);
      } catch (err) { $('#signin-error').textContent = err.message; }
    };
    $('#signup-form').onsubmit = async e => {
      e.preventDefault();
      try {
        const u = await Auth.register(formData(e.target));
        e.target.reset();
        location.hash = '#dashboard';
        showApp();
        toast(`Account created. Welcome, ${u.name.split(' ')[0]}!`);
      } catch (err) { $('#signup-error').textContent = err.message; }
    };
  }

  function bindShell() {
    window.addEventListener('hashchange', () => { UI.closeDrawer(); closeSearch(); route(); });
    $('#menu-btn').onclick = () => $('#app').classList.add('menu-open');
    $('#scrim').onclick = () => $('#app').classList.remove('menu-open');
    $('#theme-btn').onclick = () => {
      const dark = document.documentElement.dataset.theme !== 'dark';
      document.documentElement.dataset.theme = dark ? 'dark' : '';
      LS.setItem('scp.theme', dark ? 'dark' : 'light');
      $('#theme-btn i').className = dark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    };
    if (document.documentElement.dataset.theme === 'dark') $('#theme-btn i').className = 'fa-solid fa-sun';

    const toggle = (btn, pop) => $(btn).onclick = e => {
      e.stopPropagation();
      const open = $(pop).hidden;
      $$('.popover').forEach(p => { p.hidden = true; });
      $(pop).hidden = !open;
      if (open && pop === '#bell-pop') renderBell();
    };
    toggle('#bell-btn', '#bell-pop');
    toggle('#user-btn', '#user-pop');
    document.addEventListener('click', e => { if (!e.target.closest('.popover')) $$('.popover').forEach(p => { p.hidden = true; }); });
    $('#user-pop').addEventListener('click', () => { $('#user-pop').hidden = true; });
    $('#logout-btn').onclick = () => { Auth.logout(); showAuth(); toast('Signed out'); };

    $('#drawer').addEventListener('click', e => { if (e.target.id === 'drawer' || e.target.closest('[data-close-drawer]')) UI.closeDrawer(); });

    $('#search-btn').onclick = openSearch;
    $('#search').addEventListener('click', e => { if (e.target.id === 'search' || e.target.closest('a')) closeSearch(); });
    $('#search-input').addEventListener('input', e => renderSearch(e.target.value));
    $('#search-input').addEventListener('keydown', e => {
      const items = $$('#search-results a');
      const i = items.findIndex(a => a.classList.contains('sel'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
        items.forEach(a => a.classList.remove('sel'));
        if (n) { n.classList.add('sel'); n.scrollIntoView({ block: 'nearest' }); }
      }
      if (e.key === 'Enter' && items[i]) { location.hash = items[i].getAttribute('href'); closeSearch(); }
    });
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && Auth.user()) { e.preventDefault(); openSearch(); }
      if (e.key === 'Escape') {
        if (!$('#search').hidden) closeSearch();
        else if (!$('#drawer').hidden && $('#modal').hidden) UI.closeDrawer();
      }
    });
  }

  async function start() {
    bindAuth();
    bindShell();
    let mode = 'local';
    try { mode = await Store.init(); }
    catch (err) { console.error(err); toast('Could not load data', 'error'); }
    SC.autoFlagDelays();
    Store.onChange((coll, source) => {
      if (source === 'remote' && coll === 'activity' && Store.mode() === 'cloud') {
        const latest = Store.all('activity').slice().sort((a, b) => b.at.localeCompare(a.at))[0];
        const u = Auth.user();
        if (latest && u && latest.user_id !== u.id && Date.now() - new Date(latest.at).getTime() < 15000) toast(latest.text, 'live');
      }
      scheduleRender();
    });
    $('#boot').hidden = true;
    if (Auth.restore()) showApp(); else showAuth();
    if (mode === 'cloud') console.info('Connected to the online database');
  }

  return { start, go, route, render, current: () => current };
})();

/* ================== Dashboard ================== */
Pages.dashboard = {
  title: 'Dashboard',
  render(view) {
    const u = Auth.user();
    const today = todayStr();
    const products = Store.all('products');
    const pos = Store.all('purchaseOrders');
    const orders = Store.all('orders');
    const ships = Store.all('shipments');
    const stockValue = sum(products, p => SC.stock(p) * p.unit_cost);
    const openPOs = pos.filter(p => p.status !== 'Completed');
    const openOrders = orders.filter(o => o.status !== 'Completed');
    const doneShips = ships.filter(s => s.status === 'Completed' && s.direction === 'Outbound');
    const onTime = doneShips.filter(s => s.delivered_date <= s.eta).length;
    const onTimePct = pct(onTime, doneShips.length);
    const thisMonth = monthKey(today);
    const monthSales = sum(orders.filter(o => monthKey(o.order_date) === thisMonth), o => o.total);
    const prevKey = lastMonths(2)[0];
    const prevSales = sum(orders.filter(o => monthKey(o.order_date) === prevKey), o => o.total);
    const growth = prevSales ? Math.round((monthSales - prevSales) / prevSales * 100) : 0;
    const completedPOs = pos.filter(p => p.status === 'Completed' && p.received_date);
    const avgLead = completedPOs.length ? (avg(completedPOs, p => daysBetween(p.order_date, p.received_date))).toFixed(1) : '-';
    const alerts = SC.alerts();
    const hour = new Date().getHours();
    const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

    const months = lastMonths(6);
    const salesSeries = months.map(m => sum(orders.filter(o => monthKey(o.order_date) === m), o => o.total));
    const buySeries = months.map(m => sum(pos.filter(p => monthKey(p.order_date) === m && p.status !== 'Planned'), p => p.total));
    const shipCounts = STATUSES.map(s => ({ label: s, value: ships.filter(x => x.status === s).length, color: Charts.STATUS_COLORS[s] }));
    const feed = Store.all('activity').slice().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
    const lowCount = products.filter(p => SC.stock(p) <= p.reorder_level).length;

    view.innerHTML = `
      <div class="hello">
        <div><h1>${hello}, ${esc(u.name.split(' ')[0])}</h1>
        <p>${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${esc(Store.settings().company)}</p></div>
        <div class="page-actions">
          ${Auth.can('manage-po') ? '<a class="btn" href="#procurement?new=po"><i class="fa-solid fa-file-circle-plus"></i>Purchase order</a>' : ''}
          ${Auth.can('manage-orders') ? '<a class="btn primary" href="#orders?new=1"><i class="fa-solid fa-plus"></i>New order</a>' : '<a class="btn primary" href="#inventory"><i class="fa-solid fa-boxes-stacked"></i>Check stock</a>'}
        </div>
      </div>

      <div class="flow" aria-label="Supply chain at a glance">
        <a href="#suppliers"><span class="f-step"><i class="fa-solid fa-handshake"></i>Source</span><span class="f-num">${Store.where('suppliers', s => s.status === 'Active').length}</span><span class="f-sub">active suppliers</span></a>
        <a href="#procurement"><span class="f-step"><i class="fa-solid fa-file-invoice"></i>Procure</span><span class="f-num">${openPOs.length}</span><span class="f-sub">open purchase orders</span></a>
        <a href="#inventory"><span class="f-step"><i class="fa-solid fa-warehouse"></i>Store</span><span class="f-num">${num(sum(products, SC.stock))}</span><span class="f-sub">units in ${Store.all('warehouses').length} warehouses</span></a>
        <a href="#orders"><span class="f-step"><i class="fa-solid fa-cart-shopping"></i>Fulfil</span><span class="f-num">${openOrders.length}</span><span class="f-sub">orders being fulfilled</span></a>
        <a href="#logistics"><span class="f-step"><i class="fa-solid fa-truck-fast"></i>Deliver</span><span class="f-num">${ships.filter(s => s.status === 'In Progress').length}</span><span class="f-sub">shipments in transit</span></a>
      </div>

      <div class="grid g-4 mt">
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-indian-rupee-sign"></i>Sales this month</span><span class="k-value">${rupeesShort(monthSales)}</span>
          <span class="k-sub"><span class="${growth >= 0 ? 'up' : 'down'}"><i class="fa-solid fa-arrow-${growth >= 0 ? 'up' : 'down'}"></i> ${Math.abs(growth)}%</span> vs last month</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-cubes"></i>Inventory value</span><span class="k-value">${rupeesShort(stockValue)}</span>
          <span class="k-sub">${lowCount} item${lowCount === 1 ? '' : 's'} at or below reorder level</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-stopwatch"></i>On-time delivery</span><span class="k-value">${onTimePct}%</span>
          <span class="k-sub">${onTime} of ${doneShips.length} delivered shipments</span></div>
        <div class="card kpi"><span class="k-label"><i class="fa-solid fa-hourglass-half"></i>Avg. supplier lead time</span><span class="k-value">${avgLead} <small style="font-size:14px;font-weight:400">days</small></span>
          <span class="k-sub">from PO to goods received</span></div>
      </div>

      <div class="grid g-main mt">
        <div class="card">
          <div class="card-head"><h3>Needs attention</h3><span class="muted">${alerts.length} item${alerts.length === 1 ? '' : 's'}</span></div>
          ${alerts.length ? `<ul class="attention">${alerts.slice(0, 7).map(a => `<li class="${a.level}"><span class="dot"><i class="fa-solid ${a.icon}"></i></span><span class="t">${esc(a.text)}</span><a class="btn sm" href="${esc(a.link)}">${a.action ? esc(a.action) : 'Open'}</a></li>`).join('')}</ul>
            ${alerts.length > 7 ? `<div class="table-foot"><span>+ ${alerts.length - 7} more</span>${Auth.can('view-reports') ? '<a href="#reports?tab=alerts">See all alerts</a>' : ''}</div>` : ''}`
            : '<div class="all-clear"><i class="fa-solid fa-circle-check"></i>Everything is on track. Nice!</div>'}
        </div>
        <div class="card">
          <div class="card-head"><h3>Shipments by status</h3><a class="small" href="#logistics">View all</a></div>
          <div class="card-body">${Charts.donut(shipCounts, 'shipments')}</div>
        </div>
      </div>

      <div class="grid g-main mt">
        <div class="card">
          <div class="card-head"><h3>Sales vs purchases</h3><div class="legend"><span><i style="background:#0EA5E9"></i>Sales</span><span><i style="background:#0F4C75"></i>Purchases</span></div></div>
          <div class="card-body">${Charts.bars({ labels: months.map(monthLabel), series: [{ name: 'Sales', values: salesSeries, color: '#0EA5E9' }, { name: 'Purchases', values: buySeries, color: '#0F4C75' }], fmt: rupeesShort })}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Recent activity</h3>${Store.mode() === 'cloud' ? '<span class="pill pill-green">Live</span>' : ''}</div>
          <ul class="feed">${feed.map(a => `<li><i class="fa-solid ${esc(a.icon)}"></i><span>${esc(a.text)}<small>${timeAgo(a.at)}</small></span></li>`).join('') || '<li class="muted">No activity yet</li>'}</ul>
        </div>
      </div>`;
  }
};

/* ================== Profile ================== */
Pages.profile = {
  title: 'My profile',
  render(view) {
    const u = Auth.user();
    view.innerHTML = UI.pageHead('My profile', 'Your details and password') + `
      <div class="grid g-2">
        <div class="card">
          <div class="profile-head"><span class="avatar">${esc(initials(u.name))}</span><div><h3>${esc(u.name)}</h3><p class="muted">${esc(u.title || u.role)} · ${esc(u.email)}</p></div></div>
          <form class="card-body stack" id="profile-form">
            <div class="form-grid">
              <label>Full name<input name="name" required value="${esc(u.name)}"></label>
              <label>Phone<input name="phone" value="${esc(u.phone || '')}"></label>
              <label class="full">Job title<input name="title" value="${esc(u.title || '')}"></label>
            </div>
            <div class="form-actions" style="margin-top:4px"><button class="btn primary">Save changes</button></div>
          </form>
        </div>
        <div class="card">
          <div class="card-head"><h3>Change password</h3></div>
          <form class="card-body stack" id="pw-form">
            <label>Current password<input type="password" name="old" required></label>
            <label>New password<input type="password" name="pw" required minlength="6"></label>
            <p class="form-error" id="pw-error"></p>
            <div class="form-actions" style="margin-top:4px"><button class="btn">Update password</button></div>
          </form>
        </div>
      </div>`;
    $('#profile-form').onsubmit = e => {
      e.preventDefault();
      const f = formData(e.target);
      if (f.name.length < 3) return toast('Name is too short', 'error');
      Store.put('users', { ...Auth.user(), ...f });
      toast('Profile saved');
    };
    $('#pw-form').onsubmit = async e => {
      e.preventDefault();
      const f = formData(e.target);
      const me = Auth.user();
      if (await hashPassword(f.old) !== me.password) { $('#pw-error').textContent = 'Current password is wrong.'; return; }
      if (f.pw.length < 6) { $('#pw-error').textContent = 'Use at least 6 characters.'; return; }
      Store.put('users', { ...me, password: await hashPassword(f.pw) });
      e.target.reset();
      $('#pw-error').textContent = '';
      toast('Password updated');
    };
  }
};

/* ================== Users & Settings (Admin) ================== */
Pages.team = {
  title: 'Users & Settings',
  allowed: () => Auth.can('manage-users'),
  state: { sort: 'name', dir: 1 },
  render(view) {
    const st = Store.settings();
    const me = Auth.user();
    const cols = [
      { key: 'name', label: 'Name', main: true, cell: u => `<b>${esc(u.name)}</b><small>${esc(u.email)}</small>` },
      { key: 'title', label: 'Job title' },
      { key: 'role', label: 'Role', cell: u => u.id === me.id ? pill(u.role, 'blue') : `<select data-role="${esc(u.id)}" aria-label="Role">${options(Auth.ROLES, u.role)}</select>` },
      { key: 'disabled', label: 'Status', cell: u => u.disabled ? pill('Disabled', 'red') : pill('Active', 'green') },
      { key: 'x', label: '', sort: false, cell: u => u.id === me.id ? '' : `<div class="row-actions"><button class="btn sm" data-toggle="${esc(u.id)}">${u.disabled ? 'Enable' : 'Disable'}</button></div>` }
    ];
    view.innerHTML = UI.pageHead('Users & Settings', 'Who can sign in, what they can do, and alert rules') + `
      <div class="grid g-main">
        <div class="card">
          <div class="card-head"><h3>Team</h3><span class="muted">${Store.all('users').length} users</span></div>
          ${UI.table('users-table', cols, Store.all('users'), this.state)}
          <div class="table-foot"><span>Admin: everything · Manager: suppliers, buying, orders, reports · Warehouse: stock, receiving, dispatch</span></div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Company & alerts</h3></div>
          <form class="card-body stack" id="settings-form">
            <label>Company name<input name="company" value="${esc(st.company)}"></label>
            <div class="form-grid"><label>City<input name="city" value="${esc(st.city)}"></label><label>GSTIN<input name="gstin" value="${esc(st.gstin || '')}"></label></div>
            <label class="check"><input type="checkbox" name="lowStockAlerts" ${st.lowStockAlerts !== false ? 'checked' : ''}> Alert me about low stock</label>
            <label class="check"><input type="checkbox" name="delayAlerts" ${st.delayAlerts !== false ? 'checked' : ''}> Alert me about late shipments and POs</label>
            <label>Warn about contracts ending within (days)<input type="number" min="1" name="contractAlertDays" value="${esc(st.contractAlertDays || 30)}"></label>
            <div class="form-actions" style="margin-top:4px"><button class="btn primary">Save settings</button></div>
          </form>
          <div class="card-body" style="border-top:1px solid var(--line-2)">
            <p class="small muted" style="margin-bottom:10px">Demo data</p>
            <button class="btn" id="reset-demo" ${Store.mode() === 'cloud' ? 'disabled title="Not available on the shared online copy"' : ''}><i class="fa-solid fa-rotate-left"></i>Reset demo data</button>
          </div>
        </div>
      </div>`;
    UI.bindTable(view, 'users-table', this.state, () => App.render());
    $$('[data-role]', view).forEach(s => s.onchange = () => {
      const u = Store.get('users', s.dataset.role);
      Store.put('users', { ...u, role: s.value });
      Store.log(`${me.name} changed ${u.name}'s role to ${s.value}`, 'fa-user-shield');
      toast(`${u.name} is now ${s.value}`);
    });
    $$('[data-toggle]', view).forEach(b => b.onclick = () => {
      const u = Store.get('users', b.dataset.toggle);
      Store.put('users', { ...u, disabled: !u.disabled });
      toast(u.disabled ? `${u.name} can sign in again` : `${u.name} can no longer sign in`);
    });
    $('#settings-form').onsubmit = e => {
      e.preventDefault();
      const f = formData(e.target);
      Store.put('settings', { ...st, ...f, id: 'app', lowStockAlerts: !!f.lowStockAlerts, delayAlerts: !!f.delayAlerts, contractAlertDays: Number(f.contractAlertDays) || 30 });
      toast('Settings saved');
    };
    $('#reset-demo').onclick = async () => {
      if (!await askConfirm('This puts back the original sample data and removes your changes.', 'Reset data')) return;
      const id = me.id;
      await Store.resetDemo();
      if (!Store.get('users', id)) { Auth.logout(); location.reload(); return; }
      toast('Demo data restored');
    };
  }
};

document.addEventListener('DOMContentLoaded', App.start);
