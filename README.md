<<<<<<< HEAD
# SupplyChainPro – Supply Chain Management System

A web app that follows goods from the supplier to the customer's door: choose vendors, raise purchase orders, receive stock into warehouses, fulfil customer orders, ship them with a carrier and see how the whole chain is performing.

| | |
|---|---|
| **Task ID** | WD-LOG-005 |
| **Student code** | DAS-LOG-005 |
| **Domain** | Supply Chain Management |
| **Industry** | Logistics & Supply Chain |
| **Company** | Data Alcott Systems – www.dataalcott.com |
| **Internship** | Free Web Development Internship Online |
| **Task link** | https://www.freeinternships.in/blog/ |
| **Live website** | https://mahashreeramesh-netizen.github.io/Supply-Chain-Management-System/ |
| **Demo video (YouTube)** | https://youtu.be/Do7fUT-8iyE |
| **Database** | Not required (JavaScript arrays + localStorage) |

---

## Project Overview

SupplyChainPro is a supply chain management system for a distributor (the sample company is "Coastline Retail Distribution" in Chennai with three warehouses). It covers the full flow:

**Source → Procure → Store → Fulfil → Deliver**

- **Source** – keep a list of suppliers with contracts, lead times and ratings, and compare vendors before buying.
- **Procure** – warehouse staff raise purchase requisitions, managers approve them and turn them into purchase orders. When goods arrive the PO is received and stock goes up automatically.
- **Store** – stock is tracked per warehouse with reorder levels, transfers, adjustments and a full movement log.
- **Fulfil** – customer orders move through Received → Picked → Packed → Shipped → Delivered.
- **Deliver** – shipping an order books a shipment with a carrier, takes the stock out and gives a tracking number. Tracking updates and delays are posted on the shipment.

Everything is plain **HTML, CSS and JavaScript** – no framework, no build step, no server. Data lives in JavaScript arrays of objects (suppliers, purchase orders, inventory, orders, shipments ...) and is saved to `localStorage`. If the app is open in two tabs, a change in one shows up in the other straight away.

## Demo logins

Click a demo account on the login page to sign in.

| Role | Email | Password | Can do |
|---|---|---|---|
| Admin | admin@supplychainpro.in | admin123 | Everything, plus users, roles and settings |
| Manager | rahul@supplychainpro.in | manager123 | Suppliers, purchase orders, approvals, customer orders, carriers, reports |
| Warehouse | divya@supplychainpro.in | staff123 | Stock, transfers, requisitions, receiving goods, picking / packing / shipping |

New accounts made with **Create account** start as Warehouse staff. The admin can change the role on the **Users & Settings** page.

## Modules / Pages

| Module / Page | What it does |
|---|---|
| **Dashboard** | Supply chain flow strip (suppliers → open POs → stock → orders → shipments), KPIs (sales this month, inventory value, on-time delivery, average lead time), a **Needs attention** list with one-click actions, shipment status chart, sales vs purchases chart and recent activity |
| **Supplier Management** | Add, edit, delete suppliers; search and filter; contract details with expiry warning; performance worked out from real POs (on-time %, actual lead time, total spend); star ratings on quality, delivery, price and communication |
| **Procurement** | Purchase orders with line items (draft → sent → dispatched → received), receiving goods into a warehouse, changing expected dates, purchase requisitions with approve / reject / convert to PO, and a **vendor comparison** that scores suppliers on price, rating, on-time record and lead time |
| **Inventory Management** | Stock per warehouse, reorder levels and status (In stock / Low / Out), one-click reorder, stock adjustment and transfer between warehouses, warehouse capacity, and a movement log (received, dispatched, transfers, adjustments) |
| **Order Management** | Customer orders with items, priority and due date; fulfilment tracker (Received → Picked → Packed → Shipped → Delivered); stock check before shipping; status filters |
| **Logistics & Shipping** | Inbound and outbound shipments with carrier, tracking number, route progress and tracking history; add tracking updates, report delays, confirm delivery; carrier list with rate per kg, on-time % and average transit days |
| **Analytics & Reports** | Overview (revenue, purchases, margin, top products), supplier scorecard, cost analysis (spend by supplier / category, freight by carrier, holding cost), lead time tracking (promised vs actual), and all alerts. Export to CSV or print / save as PDF |
| **Login / Register** | Sign in, create account, three roles with different menus and permissions |
| **Users & Settings** | (Admin) change roles, disable users, company details, alert rules, reset demo data |

### Supply chain statuses

The five statuses from the task sheet are used for purchase orders, customer orders and shipments:

| Status | Meaning |
|---|---|
| **Planned** | Drafted or scheduled for later |
| **In Progress** | Active – dispatched, being picked/packed or in transit |
| **Pending** | Waiting for action (approval, supplier confirmation, pickup) |
| **Completed** | Received / delivered |
| **Delayed** | Past the expected date or held up – set automatically when a date passes |

## Features

**Core features (all done)**

- [x] Dashboard with KPIs
- [x] Supplier Management (CRUD)
- [x] Procurement Management
- [x] Inventory Management
- [x] Order Management
- [x] Logistics & Shipping
- [x] Analytics & Reports
- [x] Login / Register

**Bonus features (all done)**

- [x] Supply chain analytics charts (hand-drawn SVG, no chart library)
- [x] Supplier performance rating
- [x] Cost analysis reports
- [x] Lead time tracking
- [x] Export reports (CSV, and PDF through Print)
- [x] Alert notifications (low stock, late shipments, overdue POs, expiring contracts, requisitions to approve)
- [x] Dark mode toggle

**Extra things I added**

- Quick search (**Ctrl + K**) across suppliers, products, POs, orders and tracking numbers
- Detail side panels – click any row to see everything about it without leaving the list
- Role based access (Admin / Manager / Warehouse)
- Sortable tables, filters and CSV export on every list
- Live sync between open tabs
- Works on mobile (tables turn into cards, menu slides in)

## Technologies

- **HTML5** – one page (`index.html`) with semantic sections
- **CSS3** – custom properties for the colour theme and dark mode, CSS grid / flexbox, media queries
- **JavaScript (ES6+)** – arrays of objects for data, `localStorage` for saving, hash based routing, template literals for rendering
- **Font Awesome 6** and **IBM Plex Sans / Mono** fonts – saved locally in `vendor/` so the site works offline

Colour scheme from the task sheet: Blue `#0EA5E9`, White `#FFFFFF`, Light Gray `#F4F9FD`.

## Folder structure

```
supplychain-pro-system/
├── index.html            login screen + app shell (sidebar, top bar)
├── css/
│   └── style.css         all styles, dark mode, responsive rules, print
├── js/
│   ├── utils.js          helpers: dates, money, modal, toasts, CSV
│   ├── data.js           sample data (suppliers, products, POs, orders, shipments)
│   ├── store.js          data layer (arrays + localStorage) and shared supply chain logic
│   ├── auth.js           login, register, roles and permissions
│   ├── charts.js         SVG bar, line, donut and ranking charts
│   ├── suppliers.js      Supplier Management
│   ├── procurement.js    Purchase orders, requisitions, vendor comparison
│   ├── inventory.js      Stock, warehouses, movements
│   ├── orders.js         Customer orders and fulfilment
│   ├── logistics.js      Shipments, tracking, carriers
│   ├── reports.js        Analytics & Reports
│   └── script.js         router, top bar, search, dashboard, profile, users
├── assets/
│   ├── favicon.svg
│   └── screenshots/      34 screenshots (desktop, dark mode, mobile)
└── vendor/               Font Awesome + fonts
```

## How the data is stored

The task sheet says no database is needed, so every collection is a JavaScript array of objects. For example:

```js
// a supplier
{ id: "SUP-101", name: "Global Tech Supplies", contact: "+91 9876543210", category: "Electronics",
  rating: 4.8, lead_time: "3-5 days", status: "Active", contract: { start, end, value, terms } }

// an inventory item - stock is kept per warehouse
{ id: "P-01", product_name: "Wireless Headphones", sku: "ELEC-001",
  stock_by_wh: { "WH-A": 150, "WH-B": 64, "WH-C": 22 }, location: "A-R1-03", reorder_level: 20 }

// a purchase order
{ id: "PO-1001", supplier_id: "SUP-101", items: [{ product_id: "P-01", qty: 100, unit_cost: 1150 }],
  total: 115000, status: "Completed", order_date, expected_date, received_date }
```

`store.js` loads these arrays from `localStorage` on start (or creates the sample data on the first visit) and saves a collection whenever it changes. **Reset demo data** on the Users & Settings page brings the sample data back.

## How to run

1. Download or clone this repository.
2. Open `index.html` in Chrome, Edge or Firefox (double-click works – no server needed).
3. Click one of the demo accounts on the login page.

## Screenshots

| | |
|---|---|
| Login ![](assets/screenshots/01-login.png) | Dashboard ![](assets/screenshots/02-dashboard.png) |
| Supplier list ![](assets/screenshots/03-supplier-list.png) | Supplier details ![](assets/screenshots/04-supplier-detail.png) |
| Procurement ![](assets/screenshots/06-procurement.png) | New purchase order ![](assets/screenshots/07-create-purchase-order.png) |
| Vendor comparison ![](assets/screenshots/09-vendor-comparison.png) | Inventory ![](assets/screenshots/10-inventory.png) |
| Warehouses ![](assets/screenshots/12-warehouses.png) | Orders ![](assets/screenshots/14-orders.png) |
| Order fulfilment ![](assets/screenshots/15-order-fulfilment.png) | Logistics ![](assets/screenshots/16-logistics.png) |
| Shipment tracking ![](assets/screenshots/17-shipment-tracking.png) | Reports ![](assets/screenshots/19-reports-overview.png) |
| Supplier performance ![](assets/screenshots/20-supplier-performance.png) | Cost analysis ![](assets/screenshots/21-cost-analysis.png) |
| Dark mode ![](assets/screenshots/26-dark-mode.png) | Mobile ![](assets/screenshots/30-mobile-dashboard.png) |

All 34 screenshots are in [`assets/screenshots`](assets/screenshots).

## What I learned

- Planning the data first (how suppliers, POs, stock, orders and shipments link to each other) made the pages much easier to build.
- Keeping all saving in one place (`store.js`) meant every page just reads and writes arrays.
- Working out numbers like on-time % and lead time from the real records instead of typing them in.
- Building responsive tables that turn into cards on a phone, and a dark theme with CSS variables.

## Author

Mahashree.R – Free Web Development Internship Online, Data Alcott Systems

Task link: https://www.freeinternships.in/blog/
=======
# Supply-Chain-Management-System
**Supply Chain Management System** is a web-based application designed to manage and streamline supply chain operations, including inventory tracking, order management, supplier coordination, and delivery monitoring.
>>>>>>> fa371c1ddc90fc9cf92f26a6de77a624a44fe9ce
