/* ==========================================================
   SupplyChainPro - suppliers.js
   Supplier Management: add / edit / delete suppliers, contracts,
   performance (worked out from purchase orders) and ratings.
   ========================================================== */

const SUP_CATEGORIES = ['Electronics', 'Furniture', 'Packaging', 'Office Supplies', 'Raw Materials', 'Home & Kitchen'];
const SUP_STATUS = ['Active', 'On Hold', 'Inactive'];

Pages.suppliers = {
  title: 'Suppliers',
  state: { q: '', cat: '', status: '', sort: 'name', dir: 1 },

  render(view) {
    const s = this.state;
    const list = Store.all('suppliers').filter(x =>
      (!s.q || [x.name, x.contact_person, x.city, x.id].join(' ').toLowerCase().includes(s.q.toLowerCase())) &&
      (!s.cat || x.category === s.cat) && (!s.status || x.status === s.status));
    const stats = {};
    list.forEach(x => { stats[x.id] = SC.supplierStats(x.id); });
    const today = todayStr();

    const cols = [
      { key: 'name', label: 'Supplier', main: true, cell: x => `<b>${esc(x.name)}</b><small>${esc(x.contact_person)} · ${esc(x.city)}</small>` },
      { key: 'category', label: 'Category' },
      { key: 'rating', label: 'Rating', sort: x => x.rating, cell: x => `${stars(x.rating)} <span class="small muted">${x.rating.toFixed(1)}</span>` },
      { key: 'lead', label: 'Lead time', sort: x => x.lead_min, cell: x => esc(x.lead_time) },
      { key: 'ontime', label: 'On time', num: true, sort: x => stats[x.id].onTimePct ?? -1, cell: x => stats[x.id].onTimePct == null ? '<span class="muted">-</span>' : `${stats[x.id].onTimePct}%` },
      { key: 'contract', label: 'Contract ends', sort: x => x.contract?.end || '', cell: x => {
        if (!x.contract?.end) return '-';
        const left = daysBetween(today, x.contract.end);
        return left < 0 ? pill('Expired', 'red') : left <= 30 ? `${fmtShort(x.contract.end)} ${pill(left + ' d', 'amber')}` : fmtDate(x.contract.end);
      } },
      { key: 'status', label: 'Status', cell: x => pill(x.status, x.status === 'Active' ? 'green' : x.status === 'On Hold' ? 'amber' : 'grey') }
    ];

    view.innerHTML = UI.pageHead('Suppliers', 'Vendors you buy from, their contracts and how well they perform',
      `<button class="btn" id="sup-csv"><i class="fa-solid fa-download"></i>Export</button>
       ${Auth.can('manage-suppliers') ? '<button class="btn primary" id="sup-add"><i class="fa-solid fa-plus"></i>Add supplier</button>' : ''}`) + `
      <div class="card">
        <div class="toolbar">
          <label class="search"><i class="fa-solid fa-magnifying-glass"></i><input id="sup-q" placeholder="Search name, contact, city" value="${esc(s.q)}" aria-label="Search suppliers"></label>
          <select id="sup-cat" aria-label="Category"><option value="">All categories</option>${options(SUP_CATEGORIES, s.cat)}</select>
          <select id="sup-status" aria-label="Status"><option value="">Any status</option>${options(SUP_STATUS, s.status)}</select>
        </div>
        ${UI.table('sup-table', cols, list, s, { onRow: true, empty: emptyState('fa-handshake', 'No suppliers match', 'Try clearing the filters') })}
        <div class="table-foot"><span>${list.length} of ${Store.all('suppliers').length} suppliers</span><span>Click a row for contract, performance and ratings</span></div>
      </div>`;

    UI.bindTable(view, 'sup-table', s, () => App.render(), id => this.openDetail(id));
    $('#sup-q').oninput = debounce(e => { s.q = e.target.value; App.render(); }, 150);
    $('#sup-cat').onchange = e => { s.cat = e.target.value; App.render(); };
    $('#sup-status').onchange = e => { s.status = e.target.value; App.render(); };
    if ($('#sup-add')) $('#sup-add').onclick = () => this.form();
    $('#sup-csv').onclick = () => exportCSV('suppliers', list, [
      { label: 'ID', value: 'id' }, { label: 'Name', value: 'name' }, { label: 'Category', value: 'category' },
      { label: 'Contact person', value: 'contact_person' }, { label: 'Phone', value: 'contact' }, { label: 'Email', value: 'email' },
      { label: 'City', value: 'city' }, { label: 'Rating', value: 'rating' }, { label: 'Lead time', value: 'lead_time' },
      { label: 'On time %', value: x => stats[x.id].onTimePct ?? '' }, { label: 'Status', value: 'status' },
      { label: 'Contract end', value: x => x.contract?.end || '' }
    ]);
  },

  open(params) {
    if (params.id) this.openDetail(params.id);
    if (params.new && Auth.can('manage-suppliers')) this.form();
  },

  openDetail(id) {
    UI.openDrawer(() => {
      const x = Store.get('suppliers', id);
      if (!x) return null;
      const st = SC.supplierStats(id);
      const pos = Store.where('purchaseOrders', p => p.supplier_id === id).sort((a, b) => b.order_date.localeCompare(a.order_date));
      const products = Store.where('products', p => p.supplier_id === id);
      const left = x.contract?.end ? daysBetween(todayStr(), x.contract.end) : null;
      const r = st.reviews;
      const avgOf = k => r.length ? (avg(r, v => v[k])).toFixed(1) : '-';
      return {
        kicker: x.id, title: x.name,
        body: `
          <div class="d-actions">
            ${Auth.can('manage-po') && x.status === 'Active' ? `<a class="btn primary sm" href="#procurement?new=po&supplier=${esc(x.id)}"><i class="fa-solid fa-file-circle-plus"></i>New PO</a>` : ''}
            ${Auth.can('rate-supplier') ? '<button class="btn sm" id="d-rate"><i class="fa-regular fa-star"></i>Rate</button>' : ''}
            ${Auth.can('manage-suppliers') ? '<button class="btn sm" id="d-edit"><i class="fa-solid fa-pen"></i>Edit</button><button class="btn sm ghost" id="d-del"><i class="fa-regular fa-trash-can"></i>Delete</button>' : ''}
          </div>
          <div class="d-section"><h4>Details</h4>${UI.facts([
            ['Category', esc(x.category)], ['Status', pill(x.status, x.status === 'Active' ? 'green' : x.status === 'On Hold' ? 'amber' : 'grey')],
            ['Contact person', esc(x.contact_person)], ['Phone', `<a href="tel:${esc(x.contact)}">${esc(x.contact)}</a>`],
            ['Email', `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>`], ['City', esc(x.city)],
            ['Lead time', esc(x.lead_time)], ['Payment terms', esc(x.payment_terms || '-')]
          ])}</div>
          <div class="d-section"><h4>Performance</h4>${UI.facts([
            ['Overall rating', `${stars(x.rating)} ${x.rating.toFixed(1)}`],
            ['On-time deliveries', st.onTimePct == null ? 'No deliveries yet' : `${st.onTimePct}% of ${st.completed}`],
            ['Average actual lead time', st.avgLead == null ? '-' : `${st.avgLead} days`],
            ['Total purchases', rupees(st.spend)],
            ['Quality / Delivery', `${avgOf('quality')} / ${avgOf('delivery')}`],
            ['Price / Communication', `${avgOf('price')} / ${avgOf('communication')}`]
          ])}</div>
          ${x.contract ? `<div class="d-section"><h4>Contract</h4>${UI.facts([
            ['Contract no.', `<span class="code">${esc(x.contract.number)}</span>`], ['Value', rupees(x.contract.value)],
            ['Start', fmtDate(x.contract.start)], ['End', `${fmtDate(x.contract.end)} ${left == null ? '' : left < 0 ? pill('Expired', 'red') : left <= 30 ? pill(left + ' days left', 'amber') : ''}`]
          ])}<p class="note-box" style="margin-top:10px">${esc(x.contract.terms)}</p></div>` : ''}
          <div class="d-section"><h4>Products supplied (${products.length})</h4>
            ${products.length ? `<table class="mini-table"><tr><th>Product</th><th class="num">Cost</th><th class="num">In stock</th></tr>${products.map(p => `<tr><td><a href="#inventory?id=${p.id}">${esc(p.product_name)}</a></td><td class="num">${rupees(p.unit_cost)}</td><td class="num">${SC.stock(p)}</td></tr>`).join('')}</table>` : '<p class="muted small">None linked yet</p>'}</div>
          <div class="d-section"><h4>Purchase orders (${pos.length})</h4>
            ${pos.length ? `<table class="mini-table"><tr><th>PO</th><th>Date</th><th>Status</th><th class="num">Total</th></tr>${pos.slice(0, 8).map(p => `<tr><td><a class="code" href="#procurement?id=${p.id}">${p.id}</a></td><td>${fmtShort(p.order_date)}</td><td>${statusBadge(p.status)}</td><td class="num">${rupees(p.total)}</td></tr>`).join('')}</table>` : '<p class="muted small">No purchase orders yet</p>'}</div>
          <div class="d-section"><h4>Reviews (${r.length})</h4>
            ${r.length ? `<ul class="timeline">${r.slice().sort((a, b) => b.at.localeCompare(a.at)).map(v => `<li>${stars((v.quality + v.delivery + v.price + v.communication) / 4)} ${esc(v.comment || '')}<small>${esc(SC.userName(v.by))} · ${fmtDate(v.at.slice(0, 10))}</small></li>`).join('')}</ul>` : '<p class="muted small">No reviews yet</p>'}</div>`,
        bind: root => {
          if ($('#d-edit', root)) $('#d-edit', root).onclick = () => this.form(x);
          if ($('#d-rate', root)) $('#d-rate', root).onclick = () => this.rate(x);
          if ($('#d-del', root)) $('#d-del', root).onclick = async () => {
            if (st.open) return toast(`${x.name} has ${st.open} open purchase order(s). Close them first.`, 'error');
            if (!await askConfirm(`Delete ${x.name}? Their reviews will be removed too.`)) return;
            Store.where('reviews', v => v.supplier_id === x.id).forEach(v => Store.remove('reviews', v.id, true));
            Store.remove('suppliers', x.id);
            Store.log(`${Auth.user().name} deleted supplier ${x.name}`, 'fa-trash-can');
            UI.closeDrawer();
            toast('Supplier deleted');
          };
        }
      };
    });
  },

  form(x = null) {
    const c = x?.contract || {};
    openModal({
      title: x ? 'Edit supplier' : 'Add supplier', wide: true,
      body: `<form id="sup-form" novalidate>
        <div class="form-grid">
          <label class="full">Company name *<input name="name" required value="${esc(x?.name || '')}" placeholder="e.g. Global Tech Supplies"></label>
          <label>Category<select name="category">${options(SUP_CATEGORIES, x?.category)}</select></label>
          <label>Status<select name="status">${options(SUP_STATUS, x?.status || 'Active')}</select></label>
          <label>Contact person *<input name="contact_person" required value="${esc(x?.contact_person || '')}"></label>
          <label>Phone *<input name="contact" required value="${esc(x?.contact || '')}" placeholder="+91 98765 43210"></label>
          <label>Email<input type="email" name="email" value="${esc(x?.email || '')}"></label>
          <label>City<input name="city" value="${esc(x?.city || '')}"></label>
          <label>Lead time from (days)<input type="number" min="1" name="lead_min" value="${esc(x?.lead_min || 3)}"></label>
          <label>Lead time to (days)<input type="number" min="1" name="lead_max" value="${esc(x?.lead_max || 5)}"></label>
          <label>Payment terms<select name="payment_terms">${options(['Net 15', 'Net 30', 'Net 45', 'Advance 50%', 'Cash on delivery'], x?.payment_terms || 'Net 30')}</select></label>
          <label>Starting rating (1-5)<input type="number" min="1" max="5" step="0.1" name="rating" value="${esc(x?.rating ?? 4)}"></label>
          <label>Contract start<input type="date" name="c_start" value="${esc(c.start || todayStr())}"></label>
          <label>Contract end<input type="date" name="c_end" value="${esc(c.end || addDays(todayStr(), 365))}"></label>
          <label>Contract value (₹)<input type="number" min="0" name="c_value" value="${esc(c.value || '')}"></label>
          <label class="full">Contract terms<textarea name="c_terms" rows="2">${esc(c.terms || '')}</textarea></label>
        </div>
        <p class="form-error" id="sup-error"></p>
        <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">${x ? 'Save changes' : 'Add supplier'}</button></div>
      </form>`,
      onOpen: root => {
        $('#sup-form', root).onsubmit = e => {
          e.preventDefault();
          const f = formData(e.target);
          const err = !f.name ? 'Company name is required.' : !f.contact_person ? 'Contact person is required.' : !/^[+\d\s-]{8,}$/.test(f.contact) ? 'Enter a valid phone number.'
            : Number(f.lead_max) < Number(f.lead_min) ? 'Lead time "to" must be more than "from".' : f.c_end && f.c_start && f.c_end < f.c_start ? 'Contract end is before the start.'
            : Store.all('suppliers').some(s => s.name.toLowerCase() === f.name.toLowerCase() && s.id !== x?.id) ? 'A supplier with this name already exists.' : '';
          if (err) { $('#sup-error', root).textContent = err; return; }
          const rec = {
            ...(x || { id: nextCode(Store.all('suppliers'), 'SUP', 100), created_at: new Date().toISOString(), gstin: '' }),
            name: f.name, category: f.category, status: f.status, contact_person: f.contact_person, contact: f.contact, email: f.email, city: f.city,
            lead_min: Number(f.lead_min), lead_max: Number(f.lead_max), lead_time: `${f.lead_min}-${f.lead_max} days`, payment_terms: f.payment_terms,
            rating: Math.min(5, Math.max(1, Number(f.rating) || 4)),
            contract: { number: c.number || 'CT-' + Math.floor(2500 + Math.random() * 900), start: f.c_start, end: f.c_end, value: Number(f.c_value) || 0, terms: f.c_terms }
          };
          Store.put('suppliers', rec);
          Store.log(`${Auth.user().name} ${x ? 'updated' : 'added'} supplier ${rec.name}`, 'fa-handshake');
          closeModal();
          toast(x ? 'Supplier updated' : 'Supplier added');
          if (!x) this.openDetail(rec.id);
        };
      }
    });
  },

  rate(x) {
    const crit = [['quality', 'Product quality'], ['delivery', 'On-time delivery'], ['price', 'Pricing'], ['communication', 'Communication']];
    const val = { quality: 4, delivery: 4, price: 4, communication: 4 };
    openModal({
      title: `Rate ${x.name}`,
      body: `<form id="rate-form"><div class="rating-grid">${crit.map(([k, l]) => `<span>${l}</span><span class="rate-input" data-k="${k}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}" aria-label="${n} stars"><i class="fa-solid fa-star"></i></button>`).join('')}</span>`).join('')}</div>
        <label style="margin-top:14px">Comment<textarea name="comment" rows="2" placeholder="What went well, what didn't?"></textarea></label>
        <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save rating</button></div></form>`,
      onOpen: root => {
        const paint = () => $$('.rate-input', root).forEach(g => $$('button', g).forEach(b => b.classList.toggle('on', Number(b.dataset.n) <= val[g.dataset.k])));
        $$('.rate-input', root).forEach(g => g.onclick = e => { const b = e.target.closest('button'); if (b) { val[g.dataset.k] = Number(b.dataset.n); paint(); } });
        paint();
        $('#rate-form', root).onsubmit = e => {
          e.preventDefault();
          Store.put('reviews', { id: newId('RV'), supplier_id: x.id, ...val, comment: formData(e.target).comment, by: Auth.user().id, at: new Date().toISOString() });
          const all = Store.where('reviews', r => r.supplier_id === x.id);
          const rating = Math.round(avg(all, r => (r.quality + r.delivery + r.price + r.communication) / 4) * 10) / 10;
          Store.put('suppliers', { ...Store.get('suppliers', x.id), rating });
          Store.log(`${Auth.user().name} rated ${x.name} (${rating.toFixed(1)} overall)`, 'fa-star');
          closeModal();
          toast('Thanks, rating saved');
        };
      }
    });
  }
};
