/* ==========================================================
   SupplyChainPro - store.js
   The data layer. Pages never touch localStorage directly, they
   read and write through Store.

   - Each collection (suppliers, products, orders ...) is a plain
     JavaScript array of objects, as the task sheet asks, saved to
     localStorage.
   - When another tab saves, the browser fires a "storage" event
     and that collection is reloaded, so two open tabs stay in sync.
   - If a cloud adapter is set on window.SupplyChainCloud, the same
     arrays are synced with an online database instead (used for
     the hosted demo only).
   ========================================================== */

const Store = (() => {
  const COLLECTIONS = ['users', 'settings', 'warehouses', 'suppliers', 'products', 'purchaseOrders', 'requisitions',
    'orders', 'carriers', 'shipments', 'movements', 'reviews', 'notifications', 'activity'];
  const PREFIX = 'scp.';
  const DATA_VERSION = '2';

  const data = {};
  const listeners = [];
  let backend = null;
  COLLECTIONS.forEach(c => { data[c] = []; });

  function emit(coll, source) {
    listeners.forEach(fn => { try { fn(coll, source); } catch (err) { console.error(err); } });
  }

  /* ----- localStorage backend ----- */
  const local = {
    name: 'local',
    async init() {
      if (LS.getItem(PREFIX + 'version') !== DATA_VERSION) await this.seed();
      COLLECTIONS.forEach(c => {
        try { data[c] = JSON.parse(LS.getItem(PREFIX + c)) || []; } catch (e) { data[c] = []; }
      });
      window.addEventListener('storage', e => {
        if (!e.key || !e.key.startsWith(PREFIX)) return;
        const coll = e.key.slice(PREFIX.length);
        if (!COLLECTIONS.includes(coll)) return;
        try { data[coll] = JSON.parse(e.newValue) || []; } catch (err) { data[coll] = []; }
        emit(coll, 'remote');
      });
    },
    async seed() {
      const seed = await SeedData.build(hashPassword);
      COLLECTIONS.forEach(c => LS.setItem(PREFIX + c, JSON.stringify(seed[c] || [])));
      LS.setItem(PREFIX + 'version', DATA_VERSION);
    },
    save(coll) {
      try { LS.setItem(PREFIX + coll, JSON.stringify(data[coll])); }
      catch (e) { toast('Browser storage is full', 'error'); }
    },
    write(coll) { this.save(coll); },
    remove(coll) { this.save(coll); }
  };

  function persist(p, what) {
    if (p && p.catch) p.catch(err => { console.error(err); toast(`Could not ${what} - check your connection`, 'error'); });
  }

  return {
    COLLECTIONS,

    async init() {
      if (window.SupplyChainCloud) {
        try {
          backend = await window.SupplyChainCloud.connect({
            collections: COLLECTIONS,
            setCollection(coll, items) { data[coll] = items; emit(coll, 'remote'); }
          });
        } catch (err) {
          console.warn('Online database not reachable, using browser storage', err);
          backend = null;
        }
      }
      if (!backend) {
        backend = local;
        await local.init();
      }
      return backend.name;
    },

    mode() { return backend ? backend.name : 'local'; },
    all(coll) { return data[coll] || []; },
    get(coll, id) { return (data[coll] || []).find(x => String(x.id) === String(id)) || null; },
    where(coll, fn) { return (data[coll] || []).filter(fn); },

    // add or update one record (matched by id)
    put(coll, item, silent = false) {
      const list = data[coll].slice();
      const i = list.findIndex(x => String(x.id) === String(item.id));
      if (i >= 0) list[i] = item; else list.push(item);
      data[coll] = list;
      persist(backend.write(coll, item), 'save');
      if (!silent) emit(coll, 'self');
      return item;
    },

    remove(coll, id, silent = false) {
      data[coll] = data[coll].filter(x => String(x.id) !== String(id));
      persist(backend.remove(coll, id), 'delete');
      if (!silent) emit(coll, 'self');
    },

    onChange(fn) { listeners.push(fn); },

    settings() {
      return data.settings.find(s => s.id === 'app') || { id: 'app', company: 'My Company', city: '', lowStockAlerts: true, delayAlerts: true, contractAlertDays: 30, defaultWarehouse: 'WH-A' };
    },

    // one line in the activity feed
    log(text, icon = 'fa-circle-info') {
      const u = Auth.user();
      this.put('activity', { id: newId('a'), text, icon, at: new Date().toISOString(), user_id: u ? u.id : '' });
      data.activity.slice().sort((a, b) => b.at.localeCompare(a.at)).slice(60).forEach(a => this.remove('activity', a.id, true));
    },

    // bell notification
    notify(text, icon = 'fa-bell', link = '') {
      this.put('notifications', { id: newId('n'), text, icon, link, at: new Date().toISOString(), read: false });
      data.notifications.slice().sort((a, b) => b.at.localeCompare(a.at)).slice(30).forEach(n => this.remove('notifications', n.id, true));
    },

    async resetDemo() {
      COLLECTIONS.forEach(c => LS.removeItem(PREFIX + c));
      LS.removeItem(PREFIX + 'version');
      await local.seed();
      COLLECTIONS.forEach(c => { data[c] = JSON.parse(LS.getItem(PREFIX + c)) || []; emit(c, 'self'); });
    }
  };
})();

/* ==========================================================
   Shared supply chain helpers (used by several pages)
   ========================================================== */
const SC = {
  stock(p) { return Object.values(p.stock_by_wh || {}).reduce((a, b) => a + (Number(b) || 0), 0); },
  stockState(p) {
    const s = SC.stock(p);
    if (s <= 0) return 'Out of stock';
    if (s <= p.reorder_level) return 'Low stock';
    return 'In stock';
  },
  stockBadge(p) {
    const st = SC.stockState(p);
    const tone = st === 'In stock' ? 'green' : st === 'Low stock' ? 'amber' : 'red';
    return pill(st, tone);
  },
  product(id) { return Store.get('products', id); },
  supplier(id) { return Store.get('suppliers', id); },
  warehouse(id) { return Store.get('warehouses', id); },
  carrier(id) { return Store.get('carriers', id); },
  userName(id) { const u = Store.get('users', id); return u ? u.name : '-'; },
  pName(id) { const p = Store.get('products', id); return p ? p.product_name : 'Deleted item'; },
  sName(id) { const s = Store.get('suppliers', id); return s ? s.name : 'Deleted supplier'; },
  whName(id) { const w = Store.get('warehouses', id); return w ? w.name : id || '-'; },
  itemsText(items) { return (items || []).map(l => `${SC.pName(l.product_id)} x ${l.qty}`).join(', '); },

  // supplier performance worked out from real purchase orders
  supplierStats(supId) {
    const pos = Store.where('purchaseOrders', p => p.supplier_id === supId);
    const done = pos.filter(p => p.status === 'Completed' && p.received_date);
    const onTime = done.filter(p => p.received_date <= p.expected_date).length;
    const leads = done.map(p => daysBetween(p.order_date, p.received_date));
    const reviews = Store.where('reviews', r => r.supplier_id === supId);
    const score = r => (r.quality + r.delivery + r.price + r.communication) / 4;
    return {
      orders: pos.length,
      spend: sum(pos.filter(p => p.status !== 'Planned'), p => p.total),
      completed: done.length,
      onTimePct: done.length ? Math.round(onTime / done.length * 100) : null,
      avgLead: leads.length ? Math.round(avg(leads, x => x) * 10) / 10 : null,
      open: pos.filter(p => !['Completed'].includes(p.status)).length,
      reviewScore: reviews.length ? Math.round(avg(reviews, score) * 10) / 10 : null,
      reviews
    };
  },

  // things that need someone's attention, shown on the dashboard and the bell
  alerts() {
    const st = Store.settings();
    const today = todayStr();
    const out = [];
    if (st.lowStockAlerts !== false) {
      Store.all('products').forEach(p => {
        const s = SC.stock(p);
        if (s <= 0) out.push({ level: 'red', icon: 'fa-box-open', text: `${p.product_name} is out of stock`, link: '#inventory?q=' + encodeURIComponent(p.sku), action: 'Reorder', key: 'stock-' + p.id });
        else if (s <= p.reorder_level) out.push({ level: 'amber', icon: 'fa-arrow-trend-down', text: `${p.product_name} is low (${s} ${p.unit} left, reorder at ${p.reorder_level})`, link: '#inventory?q=' + encodeURIComponent(p.sku), action: 'Reorder', key: 'stock-' + p.id });
      });
    }
    if (st.delayAlerts !== false) {
      Store.all('shipments').filter(s => s.status === 'Delayed').forEach(s => out.push({ level: 'red', icon: 'fa-truck', text: `Shipment ${s.id} to ${s.destination} is delayed (ETA was ${fmtShort(s.eta)})`, link: '#logistics?id=' + s.id, key: 'shp-' + s.id }));
      Store.all('purchaseOrders').filter(p => p.status !== 'Completed' && p.status !== 'Planned' && p.expected_date < today).forEach(p => out.push({ level: 'red', icon: 'fa-file-invoice', text: `${p.id} from ${SC.sName(p.supplier_id)} is ${daysBetween(p.expected_date, today)} day${daysBetween(p.expected_date, today) === 1 ? '' : 's'} overdue`, link: '#procurement?id=' + p.id, key: 'po-' + p.id }));
      Store.all('orders').filter(o => o.status !== 'Completed' && o.due_date < today).forEach(o => out.push({ level: 'amber', icon: 'fa-cart-shopping', text: `Order ${o.id} for ${o.customer} is past its due date`, link: '#orders?id=' + o.id, key: 'so-' + o.id }));
    }
    const days = Number(st.contractAlertDays) || 30;
    Store.all('suppliers').filter(s => s.status !== 'Inactive' && s.contract && s.contract.end).forEach(s => {
      const left = daysBetween(today, s.contract.end);
      if (left >= 0 && left <= days) out.push({ level: 'blue', icon: 'fa-file-signature', text: `Contract with ${s.name} ends in ${left} days`, link: '#suppliers?id=' + s.id, key: 'ct-' + s.id });
    });
    const pendingReq = Store.where('requisitions', r => r.status === 'Pending').length;
    if (pendingReq) out.push({ level: 'blue', icon: 'fa-clipboard-list', text: `${pendingReq} purchase requisition${pendingReq > 1 ? 's' : ''} waiting for approval`, link: '#procurement?tab=requisitions', key: 'req' });
    const order = { red: 0, amber: 1, blue: 2 };
    return out.sort((a, b) => order[a.level] - order[b.level]);
  },

  // anything past its date gets marked Delayed automatically
  autoFlagDelays() {
    const today = todayStr();
    let changed = 0;
    Store.all('shipments').forEach(s => {
      if (['In Progress', 'Pending'].includes(s.status) && s.eta && s.eta < today) {
        Store.put('shipments', { ...s, status: 'Delayed' }, true); changed++;
      }
    });
    Store.all('purchaseOrders').forEach(p => {
      if (['In Progress', 'Pending'].includes(p.status) && p.expected_date < today) {
        Store.put('purchaseOrders', { ...p, status: 'Delayed' }, true); changed++;
      }
    });
    return changed;
  }
};
