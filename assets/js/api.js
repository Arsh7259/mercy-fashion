// ============================================================
// MERCY — Dual-Mode Backend API Client
// Uses real Python REST API (/api/*) when running server/app.py,
// seamlessly falls back to persistent localStorage backend on GitHub Pages.
// ============================================================

import { PRODUCTS, GENRES, COUPONS, SEEDED_REVIEWS, PINCODE_MAP } from './catalog.js';

const STORAGE_KEY = 'mercy_store_state_v1';

let backendMode = 'checking'; // 'rest' | 'local'
let healthChecked = null;

function defaultState() {
  return {
    user: null,
    users: [],
    cart: [
      { productId: 'm-01', size: 'L', color: 'Oatmeal', qty: 1 },
    ],
    wishlist: ['w-01', 'm-03'],
    appliedCoupon: null,
    orders: [
      {
        id: 'MRC-2026-8412',
        createdAt: '2026-12-16T10:25:00Z',
        status: 'Shipped',
        step: 3,
        items: [
          { productId: 'w-03', name: 'Heritage Trench Coat in Trench Beige', size: 'M', color: 'Trench Beige', qty: 1, price: 6499, mrp: 9999, image: 'assets/images/w-03.webp' },
        ],
        subtotal: 6499,
        discount: 3500,
        couponDiscount: 500,
        couponCode: 'VINTAGE500',
        deliveryFee: 0,
        total: 5999,
        paymentMethod: 'UPI',
        address: { fullName: 'Guest Shopper', phone: '9876543210', line1: '24 Heritage Courtyard, Sector 17', city: 'Chandigarh', pincode: '160017' },
      },
    ],
    reviews: [...SEEDED_REVIEWS],
    addresses: [
      { id: 'addr-1', fullName: 'Guest Shopper', phone: '9876543210', line1: '24 Heritage Courtyard, Sector 17', city: 'Chandigarh', state: 'Punjab', pincode: '160017', label: 'Home' },
    ],
    newsletter: [],
  };
}

function readLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = defaultState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  } catch {
    return defaultState();
  }
}

function writeLocal(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore quota */ }
}

async function detectBackend() {
  if (healthChecked) return healthChecked;
  healthChecked = (async () => {
    const isFile = location.protocol === 'file:';
    const isGHPages = location.hostname.endsWith('github.io');
    if (isFile || isGHPages) {
      backendMode = 'local';
      return 'local';
    }
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 900);
      const res = await fetch('/api/health', { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        backendMode = 'rest';
        return 'rest';
      }
    } catch {
      /* fallback cleanly */
    }
    backendMode = 'local';
    return 'local';
  })();
  return healthChecked;
}

async function restFetch(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  async getMode() {
    return detectBackend();
  },

  async getProducts(params = {}) {
    const mode = await detectBackend();
    if (mode === 'rest') {
      const q = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'all') q.set(k, String(v));
      });
      return restFetch(`/api/products?${q.toString()}`);
    }
    let items = [...PRODUCTS];
    if (params.gender && params.gender !== 'all') {
      items = items.filter(p => p.gender === params.gender);
    }
    if (params.genre && params.genre !== 'all') {
      const gList = Array.isArray(params.genre) ? params.genre : String(params.genre).split(',');
      items = items.filter(p => gList.includes(p.genre));
    }
    if (params.era && params.era !== 'all') {
      items = items.filter(p => p.era.toLowerCase() === String(params.era).toLowerCase());
    }
    if (params.size && params.size !== 'all') {
      items = items.filter(p => p.sizes.includes(params.size));
    }
    if (params.maxPrice) {
      items = items.filter(p => p.price <= Number(params.maxPrice));
    }
    if (params.minRating) {
      items = items.filter(p => p.rating >= Number(params.minRating));
    }
    if (params.q) {
      const term = String(params.q).toLowerCase().trim();
      items = items.filter(p =>
        p.name.toLowerCase().includes(term) ||
        p.brand.toLowerCase().includes(term) ||
        p.genre.toLowerCase().includes(term) ||
        p.era.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term) ||
        p.gender.toLowerCase().includes(term) ||
        p.description.toLowerCase().includes(term)
      );
    }
    switch (params.sort) {
      case 'price-asc': items.sort((a, b) => a.price - b.price); break;
      case 'price-desc': items.sort((a, b) => b.price - a.price); break;
      case 'rating': items.sort((a, b) => b.rating - a.rating); break;
      case 'discount':
        items.sort((a, b) => ((b.mrp - b.price) / b.mrp) - ((a.mrp - a.price) / a.mrp));
        break;
      default: break;
    }
    return { products: items, total: items.length, genres: GENRES };
  },

  async getProductById(id) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch(`/api/products/${encodeURIComponent(id)}`);
    const product = PRODUCTS.find(p => p.id === id);
    if (!product) throw new Error('Product not found');
    const st = readLocal();
    const reviews = st.reviews.filter(r => r.productId === id);
    const related = PRODUCTS.filter(p => p.id !== id && (p.genre === product.genre || p.gender === product.gender)).slice(0, 4);
    return { product, reviews, related };
  },

  async getState() {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/state');
    return readLocal();
  },

  async addToCart({ productId, size, color, qty = 1 }) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/cart', { method: 'POST', body: JSON.stringify({ productId, size, color, qty }) });
    const st = readLocal();
    const product = PRODUCTS.find(p => p.id === productId);
    if (!product) throw new Error('Product not found');
    const chosenSize = size || product.sizes[Math.min(2, product.sizes.length - 1)];
    const chosenColor = color || product.colors[0].name;
    const existing = st.cart.find(i => i.productId === productId && i.size === chosenSize && i.color === chosenColor);
    if (existing) existing.qty = Math.min(10, existing.qty + qty);
    else st.cart.push({ productId, size: chosenSize, color: chosenColor, qty });
    writeLocal(st);
    return { cart: st.cart };
  },

  async updateCartItem({ index, qty, size }) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/cart', { method: 'PATCH', body: JSON.stringify({ index, qty, size }) });
    const st = readLocal();
    if (st.cart[index]) {
      if (qty !== undefined) {
        if (qty <= 0) st.cart.splice(index, 1);
        else st.cart[index].qty = Math.min(10, qty);
      }
      if (size && st.cart[index]) st.cart[index].size = size;
      writeLocal(st);
    }
    return { cart: st.cart };
  },

  async removeCartItem(index) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch(`/api/cart/${index}`, { method: 'DELETE' });
    const st = readLocal();
    st.cart.splice(index, 1);
    if (st.cart.length === 0) st.appliedCoupon = null;
    writeLocal(st);
    return { cart: st.cart, appliedCoupon: st.appliedCoupon };
  },

  async toggleWishlist(productId) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/wishlist/toggle', { method: 'POST', body: JSON.stringify({ productId }) });
    const st = readLocal();
    const idx = st.wishlist.indexOf(productId);
    const added = idx === -1;
    if (added) st.wishlist.unshift(productId);
    else st.wishlist.splice(idx, 1);
    writeLocal(st);
    return { wishlist: st.wishlist, added };
  },

  async applyCoupon(code, subtotal) {
    const clean = String(code || '').trim().toUpperCase();
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/coupons/apply', { method: 'POST', body: JSON.stringify({ code: clean, subtotal }) });
    const c = COUPONS.find(x => x.code === clean);
    if (!c) throw new Error('Invalid coupon code. Try MERCY15, VINTAGE500, or FIRSTORDER.');
    if (subtotal < c.minOrder) throw new Error(`Add ₹${(c.minOrder - subtotal).toLocaleString('en-IN')} more to unlock ${c.code}.`);
    const amount = c.type === 'percent' ? Math.min(c.maxDiscount, Math.round((subtotal * c.value) / 100)) : c.value;
    const st = readLocal();
    st.appliedCoupon = { ...c, discountAmount: amount };
    writeLocal(st);
    return { coupon: st.appliedCoupon };
  },

  async removeCoupon() {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/coupons', { method: 'DELETE' });
    const st = readLocal();
    st.appliedCoupon = null;
    writeLocal(st);
    return { coupon: null };
  },

  async checkPincode(code) {
    const clean = String(code || '').trim();
    if (!/^\d{6}$/.test(clean)) throw new Error('Enter a valid 6-digit Indian pincode.');
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch(`/api/pincode/${clean}`);
    const prefix = clean.slice(0, 2);
    const match = PINCODE_MAP[prefix] || { city: 'India Standard Zone', days: 4 };
    const eta = new Date(Date.now() + match.days * 86400000);
    const etaStr = eta.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    return { pincode: clean, serviceable: true, city: match.city, days: match.days, eta: etaStr, cod: true, freeReturnDays: 14 };
  },

  async addReview({ productId, author, rating, title, body }) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/reviews', { method: 'POST', body: JSON.stringify({ productId, author, rating, title, body }) });
    const st = readLocal();
    const review = {
      id: 'rev-' + Date.now(),
      productId,
      author: (author || 'MERCY Member').trim(),
      rating: Number(rating) || 5,
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      title: title.trim(),
      body: body.trim(),
      verified: true,
    };
    st.reviews.unshift(review);
    writeLocal(st);
    return { review };
  },

  async placeOrder({ address, paymentMethod }) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/orders', { method: 'POST', body: JSON.stringify({ address, paymentMethod }) });
    const st = readLocal();
    if (!st.cart.length) throw new Error('Your shopping bag is empty.');
    let totalMrp = 0, subtotal = 0;
    const items = st.cart.map(ci => {
      const p = PRODUCTS.find(x => x.id === ci.productId);
      totalMrp += p.mrp * ci.qty;
      subtotal += p.price * ci.qty;
      return { productId: p.id, name: p.name, size: ci.size, color: ci.color, qty: ci.qty, price: p.price, mrp: p.mrp, image: p.image };
    });
    const couponDiscount = st.appliedCoupon ? st.appliedCoupon.discountAmount : 0;
    const deliveryFee = subtotal >= 1999 ? 0 : 99;
    const total = Math.max(0, subtotal - couponDiscount + deliveryFee);
    const order = {
      id: 'MRC-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000),
      createdAt: new Date().toISOString(),
      status: 'Placed',
      step: 1,
      items,
      subtotal,
      discount: totalMrp - subtotal,
      couponDiscount,
      couponCode: st.appliedCoupon ? st.appliedCoupon.code : null,
      deliveryFee,
      total,
      paymentMethod: paymentMethod || 'UPI',
      address,
    };
    st.orders.unshift(order);
    if (address && !st.addresses.some(a => a.line1 === address.line1 && a.pincode === address.pincode)) {
      st.addresses.unshift({ id: 'addr-' + Date.now(), ...address });
    }
    st.cart = [];
    st.appliedCoupon = null;
    writeLocal(st);
    return { order };
  },

  async cancelOrder(orderId) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, { method: 'POST' });
    const st = readLocal();
    const ord = st.orders.find(o => o.id === orderId);
    if (ord) {
      ord.status = 'Cancelled';
      ord.step = 0;
      writeLocal(st);
    }
    return { order: ord };
  },

  async register({ name, email, password }) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
    const st = readLocal();
    const cleanEmail = email.trim().toLowerCase();
    if (st.users.some(u => u.email === cleanEmail)) throw new Error('Account already exists with this email.');
    const user = { id: 'usr-' + Date.now(), name: name.trim(), email: cleanEmail, memberSince: 'Dec 2026', tier: 'MERCY Insider' };
    st.users.push({ ...user, passwordHash: btoa(password + '_mercy') });
    st.user = user;
    writeLocal(st);
    return { user };
  },

  async login({ email, password }) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    const st = readLocal();
    const cleanEmail = email.trim().toLowerCase();
    const found = st.users.find(u => u.email === cleanEmail && u.passwordHash === btoa(password + '_mercy'));
    if (!found) {
      if (cleanEmail === 'demo@mercy.in' && password === 'mercy2027') {
        st.user = { id: 'usr-demo', name: 'Arshpreet', email: cleanEmail, memberSince: 'Dec 2026', tier: 'MERCY Insider' };
        writeLocal(st);
        return { user: st.user };
      }
      throw new Error('Invalid email or password. Try demo@mercy.in / mercy2027 or register a new account.');
    }
    const { passwordHash, ...safeUser } = found;
    st.user = safeUser;
    writeLocal(st);
    return { user: safeUser };
  },

  async logout() {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/auth/logout', { method: 'POST' });
    const st = readLocal();
    st.user = null;
    writeLocal(st);
    return { ok: true };
  },

  async subscribeNewsletter(email) {
    const mode = await detectBackend();
    if (mode === 'rest') return restFetch('/api/newsletter', { method: 'POST', body: JSON.stringify({ email }) });
    const st = readLocal();
    if (!st.newsletter.includes(email)) st.newsletter.push(email);
    writeLocal(st);
    return { ok: true };
  },
};

export { PRODUCTS, GENRES, COUPONS };
