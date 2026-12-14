/* ==========================================================
   SupplyChainPro - auth.js
   Simulated login. Three roles:
   - Admin      : everything, plus users and settings
   - Manager    : suppliers, procurement, orders, logistics, reports
   - Warehouse  : inventory, receiving, picking / packing, shipments
   The logged in user's id is kept in localStorage.
   ========================================================== */

const Auth = (() => {
  const KEY = 'scp.session';
  let current = null;

  const RULES = {
    'manage-suppliers': ['Admin', 'Manager'],
    'manage-po': ['Admin', 'Manager'],
    'approve-req': ['Admin', 'Manager'],
    'raise-req': ['Admin', 'Manager', 'Warehouse'],
    'receive-po': ['Admin', 'Manager', 'Warehouse'],
    'manage-products': ['Admin', 'Manager'],
    'move-stock': ['Admin', 'Manager', 'Warehouse'],
    'manage-orders': ['Admin', 'Manager'],
    'fulfil-orders': ['Admin', 'Manager', 'Warehouse'],
    'manage-shipments': ['Admin', 'Manager', 'Warehouse'],
    'manage-carriers': ['Admin', 'Manager'],
    'view-reports': ['Admin', 'Manager'],
    'rate-supplier': ['Admin', 'Manager', 'Warehouse'],
    'manage-users': ['Admin']
  };

  return {
    ROLES: ['Admin', 'Manager', 'Warehouse'],
    user() {
      if (current) current = Store.get('users', current.id) || current;
      return current;
    },
    restore() {
      const id = LS.getItem(KEY);
      current = id ? Store.get('users', id) : null;
      return current;
    },
    can(action) {
      const u = this.user();
      return !!u && (RULES[action] || []).includes(u.role);
    },
    async login(email, password) {
      email = String(email).trim().toLowerCase();
      const u = Store.all('users').find(x => x.email.toLowerCase() === email);
      if (!u) throw new Error('No account with that email. Try a demo login below.');
      if (u.disabled) throw new Error('This account has been disabled by the admin.');
      if (u.password !== await hashPassword(password)) throw new Error('Wrong password, please try again.');
      current = u;
      LS.setItem(KEY, u.id);
      return u;
    },
    // new accounts start as Warehouse staff; the admin can change it
    async register({ name, email, password, phone }) {
      email = String(email).trim().toLowerCase();
      if (!name || name.length < 3) throw new Error('Please enter your full name.');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('That email does not look right.');
      if (!password || password.length < 6) throw new Error('Password should be at least 6 characters.');
      if (Store.all('users').some(x => x.email.toLowerCase() === email)) throw new Error('This email is already registered. Please sign in.');
      const u = {
        id: newId('u'), name, email, phone: phone || '', role: 'Warehouse', title: 'Warehouse staff',
        password: await hashPassword(password), created_at: new Date().toISOString()
      };
      Store.put('users', u);
      current = u;
      LS.setItem(KEY, u.id);
      Store.log(`${name} created an account`, 'fa-user-plus');
      return u;
    },
    logout() {
      current = null;
      LS.removeItem(KEY);
    }
  };
})();
