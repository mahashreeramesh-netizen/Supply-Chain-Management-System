/* ==========================================================
   SupplyChainPro - data.js
   Sample data for the first visit. The task sheet says to use
   placeholder data, so this builds a realistic set of suppliers,
   products, purchase orders, customer orders and shipments for a
   made-up distributor in Chennai.

   Dates are worked out from "today" so the demo always looks
   current. A small seeded random generator keeps the numbers the
   same on every reset.
   ========================================================== */

const SeedData = (() => {
  // tiny repeatable random number generator (mulberry32)
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const WAREHOUSES = [
    { id: 'WH-A', name: 'Chennai Central DC', city: 'Chennai', address: 'Plot 14, SIDCO Industrial Estate, Ambattur', manager: 'Divya Krishnan', capacity: 6000, phone: '+91 44 2625 1180' },
    { id: 'WH-B', name: 'Bengaluru Hub', city: 'Bengaluru', address: 'Survey 88, Hoskote Logistics Park', manager: 'Naveen Gowda', capacity: 4500, phone: '+91 80 2797 4412' },
    { id: 'WH-C', name: 'Coimbatore Depot', city: 'Coimbatore', address: '22 Avinashi Road, Peelamedu', manager: 'Saranya M', capacity: 2500, phone: '+91 422 257 0093' }
  ];

  const SUPPLIERS = [
    ['SUP-101', 'Global Tech Supplies', 'Electronics', 'Karthik Raman', '+91 9876543210', 'Chennai', 4.8, 3, 5, 'Active'],
    ['SUP-102', 'Furniture Express', 'Furniture', 'Meera Nair', '+91 9876543211', 'Bengaluru', 4.5, 5, 7, 'Active'],
    ['SUP-103', 'PackRight Industries', 'Packaging', 'Imran Sheikh', '+91 9840012345', 'Sriperumbudur', 4.6, 2, 3, 'Active'],
    ['SUP-104', 'Sri Lakshmi Paper Mart', 'Office Supplies', 'Lakshmi Narayanan', '+91 9444087654', 'Sivakasi', 4.2, 4, 6, 'Active'],
    ['SUP-105', 'Deccan Polymers', 'Raw Materials', 'Prakash Reddy', '+91 9989123456', 'Hyderabad', 3.9, 7, 10, 'Active'],
    ['SUP-106', 'Nila Home Appliances', 'Home & Kitchen', 'Anitha Joseph', '+91 9895011223', 'Coimbatore', 4.4, 3, 4, 'Active'],
    ['SUP-107', 'VoltEdge Components', 'Electronics', 'Rohit Mehta', '+91 9820456789', 'Pune', 4.0, 6, 9, 'Active'],
    ['SUP-108', 'Woodcraft Interiors', 'Furniture', 'Joseph Mathew', '+91 9447765432', 'Kochi', 3.4, 8, 12, 'On Hold'],
    ['SUP-109', 'Coastal Metals & Alloys', 'Raw Materials', 'Sundar Pandian', '+91 9842233445', 'Tuticorin', 4.1, 5, 8, 'Active'],
    ['SUP-110', 'PrimeOffice Distributors', 'Office Supplies', 'Vikram Shah', '+91 9898012345', 'Ahmedabad', 3.6, 6, 8, 'Inactive']
  ];

  // [id, name, sku, category, supplier, unit cost, sale price, unit, reorder level, reorder qty, stock A, B, C, bin]
  const PRODUCTS = [
    ['P-01', 'Wireless Headphones', 'ELEC-001', 'Electronics', 'SUP-101', 1150, 1799, 'pcs', 20, 100, 150, 64, 22, 'A-R1-03'],
    ['P-02', 'Bluetooth Speaker 10W', 'ELEC-002', 'Electronics', 'SUP-101', 890, 1499, 'pcs', 25, 80, 12, 6, 3, 'A-R1-05'],
    ['P-03', 'USB-C Charger 65W', 'ELEC-003', 'Electronics', 'SUP-107', 640, 1099, 'pcs', 40, 150, 210, 120, 45, 'A-R1-07'],
    ['P-04', 'Smart LED Bulb 9W', 'ELEC-004', 'Electronics', 'SUP-107', 210, 399, 'pcs', 100, 400, 520, 300, 140, 'A-R2-01'],
    ['P-05', 'Power Bank 20000mAh', 'ELEC-005', 'Electronics', 'SUP-101', 980, 1649, 'pcs', 30, 120, 0, 0, 0, 'A-R2-04'],
    ['P-06', 'HDMI Cable 2m', 'ELEC-006', 'Electronics', 'SUP-107', 120, 249, 'pcs', 60, 300, 340, 180, 90, 'A-R2-06'],
    ['P-07', 'Ergonomic Office Chair', 'FURN-001', 'Furniture', 'SUP-102', 4200, 6499, 'pcs', 10, 40, 34, 26, 8, 'A-F1-01'],
    ['P-08', 'Study Table (Oak finish)', 'FURN-002', 'Furniture', 'SUP-102', 3100, 4899, 'pcs', 8, 30, 12, 7, 3, 'A-F1-04'],
    ['P-09', 'Steel Storage Rack 5-tier', 'FURN-003', 'Furniture', 'SUP-108', 2350, 3599, 'pcs', 12, 40, 21, 14, 9, 'B-F2-02'],
    ['P-10', 'Corrugated Box 18x12x12 (50)', 'PACK-001', 'Packaging', 'SUP-103', 780, 1050, 'bundle', 50, 200, 260, 140, 85, 'A-P1-01'],
    ['P-11', 'Bubble Wrap Roll 100m', 'PACK-002', 'Packaging', 'SUP-103', 540, 760, 'roll', 30, 120, 14, 8, 4, 'A-P1-03'],
    ['P-12', 'Packing Tape 48mm (36 rolls)', 'PACK-003', 'Packaging', 'SUP-103', 690, 920, 'carton', 25, 100, 140, 70, 40, 'A-P1-05'],
    ['P-13', 'Stretch Film 500mm', 'PACK-004', 'Packaging', 'SUP-103', 410, 590, 'roll', 30, 100, 95, 44, 30, 'B-P1-02'],
    ['P-14', 'A4 Copier Paper (500 sheets)', 'OFFC-001', 'Office Supplies', 'SUP-104', 235, 320, 'ream', 150, 600, 820, 410, 260, 'A-O1-01'],
    ['P-15', 'Gel Pens (box of 50)', 'OFFC-002', 'Office Supplies', 'SUP-104', 310, 450, 'box', 40, 150, 20, 9, 5, 'A-O1-03'],
    ['P-16', 'Whiteboard Marker Set', 'OFFC-003', 'Office Supplies', 'SUP-110', 145, 230, 'set', 60, 200, 190, 85, 60, 'A-O1-05'],
    ['P-17', 'Heavy Duty Stapler', 'OFFC-004', 'Office Supplies', 'SUP-104', 260, 399, 'pcs', 30, 100, 76, 40, 18, 'A-O1-06'],
    ['P-18', 'ABS Plastic Granules 25kg', 'RAWM-001', 'Raw Materials', 'SUP-105', 3650, 4400, 'bag', 20, 60, 48, 0, 0, 'B-Y1-01'],
    ['P-19', 'Aluminium Sheet 1mm', 'RAWM-002', 'Raw Materials', 'SUP-109', 1890, 2350, 'sheet', 40, 150, 0, 96, 12, 'B-Y1-04'],
    ['P-20', 'Cotton Fabric Roll 50m', 'RAWM-003', 'Raw Materials', 'SUP-105', 2700, 3300, 'roll', 15, 50, 0, 0, 13, 'C-Y1-02'],
    ['P-21', 'Steel Water Bottle 1L', 'HOME-001', 'Home & Kitchen', 'SUP-106', 280, 499, 'pcs', 80, 300, 310, 220, 180, 'C-H1-01'],
    ['P-22', 'Non-stick Tawa 28cm', 'HOME-002', 'Home & Kitchen', 'SUP-106', 520, 849, 'pcs', 40, 120, 64, 35, 58, 'C-H1-03'],
    ['P-23', 'Pressure Cooker 5L', 'HOME-003', 'Home & Kitchen', 'SUP-106', 1380, 2149, 'pcs', 25, 80, 12, 6, 4, 'C-H1-05'],
    ['P-24', 'Mixer Grinder 750W', 'HOME-004', 'Home & Kitchen', 'SUP-106', 2450, 3699, 'pcs', 15, 50, 42, 20, 26, 'C-H1-07']
  ];

  const CUSTOMERS = [
    ['FreshMart Supermarket', 'Chennai'], ['Ganesh Electronics', 'Madurai'], ['Urban Nest Furnishings', 'Bengaluru'],
    ['Kovai Stationers', 'Coimbatore'], ['BrightPack Exports', 'Tiruppur'], ['Metro Office World', 'Hyderabad'],
    ['Sakthi Kitchenware', 'Trichy'], ['TechZone Retail', 'Kochi'], ['Annapoorna Stores', 'Salem'],
    ['Skyline Interiors', 'Mysuru'], ['Royal Plastics Ltd', 'Hosur'], ['Vizag Home Centre', 'Visakhapatnam']
  ];

  const CARRIERS = [
    { id: 'CAR-1', name: 'SwiftLine Express', mode: 'Road', code: 'SWL', contact: '1800 425 0101', rate_per_kg: 18, rating: 4.6, coverage: 'South India' },
    { id: 'CAR-2', name: 'Deccan Freight Carriers', mode: 'Road', code: 'DFC', contact: '+91 40 2345 7788', rate_per_kg: 14, rating: 4.1, coverage: 'Pan India' },
    { id: 'CAR-3', name: 'AirLink Couriers', mode: 'Air', code: 'ALC', contact: '1800 102 3030', rate_per_kg: 46, rating: 4.7, coverage: 'Metro cities' },
    { id: 'CAR-4', name: 'Konkan Rail Cargo', mode: 'Rail', code: 'KRC', contact: '+91 22 2754 9000', rate_per_kg: 9, rating: 3.8, coverage: 'West & South' },
    { id: 'CAR-5', name: 'TransIndia Roadways', mode: 'Road', code: 'TIR', contact: '+91 44 4211 6060', rate_per_kg: 12, rating: 3.6, coverage: 'Pan India' }
  ];

  // stops along the usual road routes, used for shipment checkpoints
  const ROUTE_VIA = {
    'Chennai>Madurai': ['Chengalpattu', 'Villupuram', 'Trichy'],
    'Chennai>Bengaluru': ['Sriperumbudur', 'Vellore', 'Krishnagiri'],
    'Chennai>Coimbatore': ['Vellore', 'Salem', 'Erode'],
    'Chennai>Trichy': ['Chengalpattu', 'Villupuram', 'Perambalur'],
    'Chennai>Salem': ['Vellore', 'Krishnagiri', 'Dharmapuri'],
    'Chennai>Hyderabad': ['Nellore', 'Ongole', 'Vijayawada'],
    'Chennai>Visakhapatnam': ['Nellore', 'Vijayawada', 'Rajahmundry'],
    'Chennai>Kochi': ['Salem', 'Coimbatore', 'Palakkad'],
    'Bengaluru>Mysuru': ['Ramanagara', 'Mandya'],
    'Bengaluru>Hyderabad': ['Anantapur', 'Kurnool'],
    'Bengaluru>Hosur': ['Electronic City'],
    'Bengaluru>Kochi': ['Salem', 'Coimbatore', 'Thrissur'],
    'Coimbatore>Tiruppur': ['Avinashi'],
    'Coimbatore>Kochi': ['Palakkad', 'Thrissur'],
    'Coimbatore>Madurai': ['Palani', 'Dindigul'],
    'Coimbatore>Salem': ['Erode'],
    'Coimbatore>Trichy': ['Karur']
  };

  function via(from, to) {
    return ROUTE_VIA[`${from}>${to}`] || ROUTE_VIA[`${to}>${from}`]?.slice().reverse() || ['Sorting hub'];
  }

  async function build(hash) {
    const R = rng(20261213);
    const pick = list => list[Math.floor(R() * list.length)];
    const between = (a, b) => a + Math.floor(R() * (b - a + 1));
    const today = todayStr();
    const now = new Date();
    const stamp = (dateStr, h = 10) => {
      const d = parseDate(dateStr);
      d.setHours(h, between(0, 59));
      return d.toISOString();
    };

    const out = {};

    out.users = [
      { id: 'u-admin', name: 'Mahesh Kumar', email: 'admin@supplychainpro.in', role: 'Admin', title: 'Supply Chain Head', phone: '+91 98400 11220', password: await hash('admin123'), created_at: stamp(addDays(today, -200)) },
      { id: 'u-rahul', name: 'Rahul Verma', email: 'rahul@supplychainpro.in', role: 'Manager', title: 'Procurement Manager', phone: '+91 98410 55331', password: await hash('manager123'), created_at: stamp(addDays(today, -190)) },
      { id: 'u-divya', name: 'Divya Krishnan', email: 'divya@supplychainpro.in', role: 'Warehouse', title: 'Warehouse Supervisor, Chennai', phone: '+91 98844 70021', password: await hash('staff123'), created_at: stamp(addDays(today, -170)) },
      { id: 'u-naveen', name: 'Naveen Gowda', email: 'naveen@supplychainpro.in', role: 'Warehouse', title: 'Hub Lead, Bengaluru', phone: '+91 99001 23456', password: await hash('staff123'), created_at: stamp(addDays(today, -150)) },
      { id: 'u-priya', name: 'Priya Subramanian', email: 'priya@supplychainpro.in', role: 'Manager', title: 'Logistics Coordinator', phone: '+91 97890 66412', password: await hash('manager123'), created_at: stamp(addDays(today, -120)) }
    ];

    out.settings = [{
      id: 'app', company: 'Coastline Retail Distribution Pvt Ltd', city: 'Chennai', gstin: '33AAKCC4127Q1ZP',
      lowStockAlerts: true, delayAlerts: true, contractAlertDays: 30, defaultWarehouse: 'WH-A'
    }];

    out.warehouses = WAREHOUSES.map(w => ({ ...w }));

    out.suppliers = SUPPLIERS.map(([id, name, category, contact_person, contact, city, rating, leadMin, leadMax, status], i) => {
      const start = addDays(today, -between(200, 600));
      const end = i === 2 ? addDays(today, 18) : i === 6 ? addDays(today, 26) : i === 9 ? addDays(today, -40) : addDays(today, between(60, 420));
      return {
        id, name, category, contact_person, contact, city, rating, status,
        email: contact_person.split(' ')[0].toLowerCase() + '@' + name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14) + '.in',
        lead_time: `${leadMin}-${leadMax} days`, lead_min: leadMin, lead_max: leadMax,
        payment_terms: pick(['Net 30', 'Net 45', 'Net 15', 'Advance 50%']),
        gstin: '33' + Math.random().toString(36).slice(2, 7).toUpperCase() + between(1000, 9999) + 'A1Z' + between(1, 9),
        contract: {
          number: 'CT-' + (2400 + i * 7), start, end,
          value: between(8, 60) * 100000,
          terms: pick(['Annual rate contract with quarterly price review', 'Fixed price for 12 months, free delivery above ₹50,000', 'Volume discount 4% above 500 units per month', 'Rate contract, penalties for late delivery beyond 3 days'])
        },
        notes: '',
        created_at: stamp(start)
      };
    });

    out.products = PRODUCTS.map(([id, product_name, sku, category, supplier_id, unit_cost, price, unit, reorder_level, reorder_qty, a, b, c, bin]) => ({
      id, product_name, sku, category, supplier_id, unit_cost, price, unit, reorder_level, reorder_qty,
      stock_by_wh: { 'WH-A': a, 'WH-B': b, 'WH-C': c },
      location: bin, updated_at: stamp(addDays(today, -between(0, 12)))
    }));

    out.carriers = CARRIERS.map(c => ({ ...c }));

    /* ---------- purchase orders (last ~6 months) ---------- */
    out.purchaseOrders = [];
    const activeSup = out.suppliers.filter(s => s.status !== 'Inactive');
    for (let i = 0; i < 26; i++) {
      const daysAgo = i < 20 ? Math.round(175 - i * 8.2) : between(0, 9);
      const order_date = addDays(today, -daysAgo);
      const sup = i === 0 ? out.suppliers[0] : pick(activeSup);
      const prods = out.products.filter(p => p.supplier_id === sup.id);
      const lines = [];
      const n = Math.min(prods.length, between(1, 3));
      prods.slice().sort(() => R() - 0.5).slice(0, n).forEach(p => {
        lines.push({ product_id: p.id, qty: Math.round(p.reorder_qty * (0.4 + R() * 0.7) / 10) * 10 || 10, unit_cost: p.unit_cost });
      });
      const expected_date = addDays(order_date, sup.lead_max);
      const po = {
        id: `PO-${1001 + i}`, supplier_id: sup.id, items: lines,
        total: sum(lines, l => l.qty * l.unit_cost),
        warehouse_id: pick(['WH-A', 'WH-A', 'WH-B', 'WH-C']),
        order_date, expected_date, received_date: '', status: 'Completed',
        created_by: pick(['u-rahul', 'u-admin', 'u-priya']), notes: '', requisition_id: ''
      };
      if (daysAgo > 14) {
        // received - most on time, a few late
        const late = R() < 0.22 ? between(1, 5) : 0;
        po.received_date = addDays(order_date, Math.max(1, between(sup.lead_min, sup.lead_max) + late));
        if (sup.id === 'SUP-108') po.received_date = addDays(order_date, sup.lead_max + between(3, 6));
        po.status = 'Completed';
      } else if (expected_date < today) {
        po.status = 'Delayed';
      } else {
        po.status = pick(['In Progress', 'In Progress', 'Pending', 'Planned']);
      }
      out.purchaseOrders.push(po);
    }
    // one clearly overdue PO from the on-hold supplier for the alerts panel
    const po108 = out.purchaseOrders.find(p => p.status === 'Delayed');
    if (!po108) {
      const p9 = out.products.find(p => p.id === 'P-09');
      out.purchaseOrders.push({
        id: 'PO-1027', supplier_id: 'SUP-108', items: [{ product_id: 'P-09', qty: 40, unit_cost: p9.unit_cost }],
        total: 40 * p9.unit_cost, warehouse_id: 'WH-B', order_date: addDays(today, -16), expected_date: addDays(today, -4),
        received_date: '', status: 'Delayed', created_by: 'u-rahul', notes: 'Supplier says plywood shortage', requisition_id: ''
      });
    }

    /* ---------- requisitions ---------- */
    out.requisitions = [
      { id: 'REQ-501', product_id: 'P-05', qty: 120, warehouse_id: 'WH-A', requested_by: 'u-divya', needed_by: addDays(today, 6), reason: 'Out of stock - 3 customer orders waiting', status: 'Pending', created_at: stamp(addDays(today, -1), 9), po_id: '' },
      { id: 'REQ-502', product_id: 'P-02', qty: 80, warehouse_id: 'WH-A', requested_by: 'u-divya', needed_by: addDays(today, 8), reason: 'Below reorder level before festive sale', status: 'Pending', created_at: stamp(addDays(today, -2), 15), po_id: '' },
      { id: 'REQ-503', product_id: 'P-20', qty: 40, warehouse_id: 'WH-C', requested_by: 'u-naveen', needed_by: addDays(today, 12), reason: 'Tiruppur export order next month', status: 'Approved', created_at: stamp(addDays(today, -4), 11), po_id: '' },
      { id: 'REQ-504', product_id: 'P-11', qty: 100, warehouse_id: 'WH-A', requested_by: 'u-divya', needed_by: addDays(today, 5), reason: 'Packing material running low', status: 'Pending', created_at: stamp(addDays(today, 0), 8), po_id: '' },
      { id: 'REQ-505', product_id: 'P-14', qty: 400, warehouse_id: 'WH-B', requested_by: 'u-naveen', needed_by: addDays(today, -10), reason: 'Monthly stationery stock', status: 'Converted', created_at: stamp(addDays(today, -22), 10), po_id: 'PO-1018' },
      { id: 'REQ-506', product_id: 'P-16', qty: 200, warehouse_id: 'WH-A', requested_by: 'u-divya', needed_by: addDays(today, -30), reason: 'Supplier inactive - pick another vendor', status: 'Rejected', created_at: stamp(addDays(today, -35), 12), po_id: '' }
    ];

    /* ---------- customer orders + shipments ---------- */
    out.orders = [];
    out.shipments = [];
    const sellable = out.products.filter(p => p.category !== 'Raw Materials');
    const whCity = { 'WH-A': 'Chennai', 'WH-B': 'Bengaluru', 'WH-C': 'Coimbatore' };
    const nearestWh = city => (['Bengaluru', 'Mysuru', 'Hosur', 'Hyderabad'].includes(city) ? 'WH-B' : ['Coimbatore', 'Tiruppur', 'Kochi'].includes(city) ? 'WH-C' : 'WH-A');

    for (let i = 0; i < 46; i++) {
      const daysAgo = i < 32 ? Math.round(178 - i * 5.3) : 13 - (i - 32);
      const order_date = addDays(today, -daysAgo);
      const [customer, city] = i === 44 ? CUSTOMERS[0] : pick(CUSTOMERS);
      const wh = nearestWh(city);
      const lines = [];
      const raw = city === 'Hosur' || customer.includes('Plastics') || customer.includes('Exports');
      const pool = raw ? out.products.filter(p => p.category === 'Raw Materials' || p.category === 'Packaging') : sellable;
      pool.slice().sort(() => R() - 0.5).slice(0, between(2, 4)).forEach(p => {
        lines.push({ product_id: p.id, qty: between(4, 16) * (p.price < 600 ? 10 : p.price < 2000 ? 3 : 1), price: p.price });
      });
      const total = sum(lines, l => l.qty * l.price);
      const due_date = addDays(order_date, between(4, 8));
      const o = {
        id: `SO-${2001 + i}`, customer, customer_email: 'orders@' + customer.toLowerCase().replace(/[^a-z]/g, '').slice(0, 12) + '.in',
        city, items: lines, total, order_date, due_date, warehouse_id: wh,
        priority: R() < 0.2 ? 'High' : R() < 0.6 ? 'Normal' : 'Low',
        status: 'Completed', stage: 'Delivered', shipment_id: '', created_by: pick(['u-rahul', 'u-priya', 'u-admin'])
      };

      let shipStatus = null, shipDate = '', eta = '', delivered = '';
      if (daysAgo > 7) {
        o.status = 'Completed'; o.stage = 'Delivered';
        shipDate = addDays(order_date, between(1, 2));
        eta = addDays(shipDate, between(2, 4));
        const late = R() < 0.16 ? between(1, 3) : 0;
        delivered = addDays(eta, late - (R() < 0.3 ? 1 : 0));
        shipStatus = 'Completed';
      } else if (daysAgo > 3) {
        shipDate = addDays(order_date, 1);
        eta = daysAgo === 7 ? addDays(today, -2) : addDays(today, between(0, 3));
        if (eta < today) { o.status = 'Delayed'; o.stage = 'Shipped'; shipStatus = 'Delayed'; }
        else { o.status = 'In Progress'; o.stage = 'Shipped'; shipStatus = 'In Progress'; }
      } else if (daysAgo > 1) {
        o.status = 'In Progress'; o.stage = pick(['Picked', 'Packed']);
        if (o.stage === 'Packed') { shipStatus = 'Pending'; shipDate = addDays(today, 1); eta = addDays(today, 4); }
      } else {
        o.status = R() < 0.6 ? 'Pending' : 'Planned'; o.stage = 'Received';
        if (o.status === 'Planned') o.due_date = addDays(today, between(8, 14));
      }

      if (shipStatus) {
        const carrier = city === 'Visakhapatnam' || city === 'Hyderabad' ? pick([out.carriers[1], out.carriers[2]]) : pick(out.carriers);
        const from = whCity[wh];
        const stops = via(from, city);
        const checkpoints = [];
        if (shipStatus !== 'Pending') {
          checkpoints.push({ at: stamp(shipDate, 9), place: from, note: 'Picked up from ' + WAREHOUSES.find(w => w.id === wh).name });
          const travelled = shipStatus === 'Completed' ? stops.length : Math.max(1, Math.min(stops.length, daysBetween(shipDate, today)));
          const span = shipStatus === 'Completed' ? Math.max(0, daysBetween(shipDate, delivered)) : null;
          stops.slice(0, travelled).forEach((s, k) => {
            // completed trips: spread the stops between pickup and delivery
            const day = span == null ? addDays(shipDate, k + 1) : addDays(shipDate, Math.floor(span * (k + 1) / (stops.length + 1)));
            checkpoints.push({ at: stamp(day, span == null ? 7 + k * 3 : 10 + k * 1), place: s, note: 'In transit - reached ' + s });
          });
          if (shipStatus === 'Delayed') checkpoints.push({ at: stamp(addDays(today, -1), 18), place: stops[Math.min(travelled, stops.length) - 1] || from, note: pick(['Held at checkpost for e-way bill check', 'Vehicle breakdown, replacement truck arranged', 'Heavy rain - highway closed for a day']) });
          if (shipStatus === 'Completed') checkpoints.push({ at: stamp(delivered, 17), place: city, note: 'Delivered - signed by store manager' });
        } else {
          checkpoints.push({ at: stamp(today, 8), place: from, note: 'Shipment booked, waiting for pickup' });
        }
        const weight = Math.max(4, Math.round(sum(lines, l => l.qty) * (1 + R() * 2)));
        const sh = {
          id: `SHP-${3001 + out.shipments.length}`, direction: 'Outbound', order_id: o.id, po_id: '',
          carrier_id: carrier.id, tracking: carrier.code + between(1000000, 9999999),
          origin: from, destination: city, ship_date: shipDate, eta, delivered_date: shipStatus === 'Completed' ? delivered : '',
          status: shipStatus, weight_kg: weight, cost: Math.round(weight * carrier.rate_per_kg + 250), checkpoints
        };
        out.shipments.push(sh);
        o.shipment_id = sh.id;
      }
      out.orders.push(o);
    }

    // inbound shipments for purchase orders that are on the way
    out.purchaseOrders.filter(p => p.status === 'In Progress' || p.status === 'Delayed').forEach(po => {
      const sup = out.suppliers.find(s => s.id === po.supplier_id);
      const carrier = pick(out.carriers);
      const to = whCity[po.warehouse_id];
      const shipDate = addDays(po.order_date, 1);
      const sh = {
        id: `SHP-${3001 + out.shipments.length}`, direction: 'Inbound', order_id: '', po_id: po.id,
        carrier_id: carrier.id, tracking: carrier.code + between(1000000, 9999999),
        origin: sup.city, destination: to, ship_date: shipDate, eta: po.expected_date, delivered_date: '',
        status: po.status, weight_kg: between(40, 400), cost: 0,
        checkpoints: [{ at: stamp(shipDate, 11), place: sup.city, note: 'Dispatched by ' + sup.name }]
      };
      if (po.status === 'Delayed') sh.checkpoints.push({ at: stamp(addDays(today, -2), 16), place: sup.city, note: 'Supplier reports late dispatch of balance quantity' });
      sh.cost = Math.round(sh.weight_kg * carrier.rate_per_kg + 250);
      out.shipments.push(sh);
    });

    /* ---------- stock movements (recent) ---------- */
    out.movements = [];
    let mv = 0;
    out.purchaseOrders.filter(p => p.status === 'Completed').slice(-8).forEach(po => {
      po.items.forEach(l => out.movements.push({ id: `MV-${5001 + mv++}`, product_id: l.product_id, type: 'In', qty: l.qty, warehouse_id: po.warehouse_id, to_wh: '', ref: po.id, note: 'Received against ' + po.id, at: stamp(po.received_date, 12), user_id: 'u-divya' }));
    });
    out.orders.filter(o => o.stage === 'Shipped' || o.stage === 'Delivered').slice(-12).forEach(o => {
      o.items.forEach(l => out.movements.push({ id: `MV-${5001 + mv++}`, product_id: l.product_id, type: 'Out', qty: l.qty, warehouse_id: o.warehouse_id, to_wh: '', ref: o.id, note: 'Dispatched for ' + o.id, at: stamp(addDays(o.order_date, 1), 16), user_id: 'u-divya' }));
    });
    out.movements.push({ id: `MV-${5001 + mv++}`, product_id: 'P-21', type: 'Transfer', qty: 60, warehouse_id: 'WH-A', to_wh: 'WH-C', ref: 'TR-71', note: 'Balance stock for Coimbatore orders', at: stamp(addDays(today, -3), 11), user_id: 'u-naveen' });
    out.movements.push({ id: `MV-${5001 + mv++}`, product_id: 'P-11', type: 'Adjust', qty: -4, warehouse_id: 'WH-A', to_wh: '', ref: 'CYC-12', note: 'Cycle count - 4 rolls damaged by water', at: stamp(addDays(today, -2), 17), user_id: 'u-divya' });
    out.movements.sort((a, b) => a.at.localeCompare(b.at));

    /* ---------- supplier reviews ---------- */
    out.reviews = [];
    out.suppliers.forEach((s, i) => {
      const count = s.status === 'Inactive' ? 1 : 2;
      for (let k = 0; k < count; k++) {
        const base = s.rating;
        const r = v => Math.max(1, Math.min(5, Math.round(v)));
        out.reviews.push({
          id: `RV-${101 + out.reviews.length}`, supplier_id: s.id,
          quality: r(base + (R() - 0.4)), delivery: r(base - (s.id === 'SUP-108' ? 1 : 0) + (R() - 0.5)), price: r(base + (R() - 0.6)), communication: r(base + (R() - 0.5)),
          comment: pick(['Consistent quality, packaging could be better.', 'Delivered on time for the festive rush.', 'Good rates, but invoices often come late.', 'Quick to respond on WhatsApp.', 'Two cartons short last month, replaced quickly.', 'Reliable partner, no complaints.']),
          by: pick(['u-rahul', 'u-admin', 'u-divya']), at: stamp(addDays(today, -between(5, 120)))
        });
      }
    });

    /* ---------- notifications + activity ---------- */
    const t = (minsAgo) => new Date(now.getTime() - minsAgo * 60000).toISOString();
    out.notifications = [
      { id: 'n-1', type: 'stock', icon: 'fa-box-open', text: 'Power Bank 20000mAh is out of stock at Chennai Central DC', at: t(35), read: false, link: '#inventory' },
      { id: 'n-2', type: 'delay', icon: 'fa-truck', text: 'A shipment is running late - check the Logistics page', at: t(95), read: false, link: '#logistics' },
      { id: 'n-3', type: 'po', icon: 'fa-file-invoice', text: 'REQ-504 for Bubble Wrap was raised by Divya Krishnan', at: t(140), read: false, link: '#procurement' },
      { id: 'n-4', type: 'contract', icon: 'fa-file-signature', text: 'Contract with PackRight Industries ends in 18 days', at: t(60 * 20), read: true, link: '#suppliers' }
    ];
    out.activity = [
      { id: 'a-1', text: 'Divya Krishnan raised requisition REQ-504 (Bubble Wrap Roll 100m x 100)', icon: 'fa-clipboard-list', at: t(140), user_id: 'u-divya' },
      { id: 'a-2', text: 'Rahul Verma sent ' + out.purchaseOrders[out.purchaseOrders.length - 1].id + ' to supplier', icon: 'fa-paper-plane', at: t(60 * 5), user_id: 'u-rahul' },
      { id: 'a-3', text: 'Cycle count at Chennai Central DC: 4 bubble wrap rolls written off', icon: 'fa-scale-balanced', at: t(60 * 26), user_id: 'u-divya' },
      { id: 'a-4', text: 'Naveen Gowda transferred 60 Steel Water Bottles to Coimbatore Depot', icon: 'fa-right-left', at: t(60 * 70), user_id: 'u-naveen' },
      { id: 'a-5', text: 'Priya Subramanian booked SwiftLine Express for 3 outbound orders', icon: 'fa-truck-fast', at: t(60 * 30), user_id: 'u-priya' }
    ];

    return out;
  }

  return { build, via, WAREHOUSES };
})();
