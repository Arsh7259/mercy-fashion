// ============================================================
// MERCY — Full E-Commerce Single Page Application
// Complete Myntra-grade navigation, 3D cards & dual backend
// ============================================================

import { api, PRODUCTS, GENRES, COUPONS } from './api.js';
import { HERO_SLIDES, formatINR, discountPercent } from './catalog.js';
import { bindTiltCards, bindPDP3DStage } from './tilt.js';

const appEl = document.getElementById('app');
const bagBadge = document.getElementById('bag-count');
const wishBadge = document.getElementById('wishlist-count');
const searchInput = document.getElementById('global-search');
const searchDrop = document.getElementById('search-dropdown');
const statusEl = document.getElementById('backend-status');

let appState = { cart: [], wishlist: [], appliedCoupon: null, orders: [], reviews: [], user: null, addresses: [] };
let heroIndex = 0;
let heroTimer = null;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toast(msg) {
  const stack = document.getElementById('toast-stack');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span style="color:#E4C38B;">✦</span><span>${esc(msg)}</span>`;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

function updateBadges() {
  const qtySum = (appState.cart || []).reduce((a, b) => a + b.qty, 0);
  bagBadge.textContent = String(qtySum);
  bagBadge.style.display = qtySum > 0 ? 'flex' : 'none';

  const wCount = (appState.wishlist || []).length;
  wishBadge.textContent = String(wCount);
  wishBadge.style.display = wCount > 0 ? 'flex' : 'none';
}

async function syncState() {
  appState = await api.getState();
  updateBadges();
}

function openModal(html) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" id="active-modal">
      <div class="modal-panel">${html}</div>
    </div>`;
  const bd = document.getElementById('active-modal');
  bd.addEventListener('click', (e) => {
    if (e.target === bd || e.target.closest('[data-close-modal]')) root.innerHTML = '';
  });
}

function openSizeChart() {
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <h2 style="font-family:var(--font-display);font-size:32px;margin:0;">MERCY Size Guide</h2>
      <button data-close-modal style="background:none;border:none;font-size:26px;cursor:pointer;color:var(--ink);">×</button>
    </div>
    <p style="color:var(--ink-muted);font-size:13.5px;margin:6px 0 0;">All measurements in inches. Between sizes? Size up for a relaxed editorial drape.</p>
    <h4 style="margin:18px 0 4px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);">Tops, Shirts &amp; Outerwear</h4>
    <table class="size-table">
      <thead><tr><th>Size</th><th>Chest</th><th>Shoulder</th><th>Length</th></tr></thead>
      <tbody>
        <tr><td><strong>XS</strong></td><td>34–36"</td><td>16.5"</td><td>26.5"</td></tr>
        <tr><td><strong>S</strong></td><td>36–38"</td><td>17.2"</td><td>27.5"</td></tr>
        <tr><td><strong>M</strong></td><td>38–40"</td><td>18.0"</td><td>28.5"</td></tr>
        <tr><td><strong>L</strong></td><td>40–42"</td><td>18.8"</td><td>29.5"</td></tr>
        <tr><td><strong>XL</strong></td><td>42–44"</td><td>19.5"</td><td>30.5"</td></tr>
        <tr><td><strong>XXL</strong></td><td>44–46"</td><td>20.2"</td><td>31.2"</td></tr>
      </tbody>
    </table>
    <h4 style="margin:18px 0 4px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);">Trousers &amp; Denim</h4>
    <table class="size-table">
      <thead><tr><th>Size</th><th>Waist</th><th>Hip</th><th>Inseam</th></tr></thead>
      <tbody>
        <tr><td><strong>28 / XS</strong></td><td>28"</td><td>37"</td><td>29.5"</td></tr>
        <tr><td><strong>30 / S</strong></td><td>30"</td><td>39"</td><td>30.0"</td></tr>
        <tr><td><strong>32 / M</strong></td><td>32"</td><td>41"</td><td>30.5"</td></tr>
        <tr><td><strong>34 / L</strong></td><td>34"</td><td>43"</td><td>31.0"</td></tr>
        <tr><td><strong>36 / XL</strong></td><td>36"</td><td>45"</td><td>31.5"</td></tr>
      </tbody>
    </table>
  `);
}

// ==================== REUSABLE 3D PRODUCT CARD ====================
function productCardHTML(p) {
  const off = discountPercent(p.price, p.mrp);
  const wished = (appState.wishlist || []).includes(p.id);
  const isVintage = p.era === 'Vintage';
  return `
    <div class="tilt-stage">
      <article class="product-card-3d" data-product-link="${p.id}">
        <div class="card-glare"></div>
        <div class="product-media">
          <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" />
          <span class="product-badge ${isVintage ? 'vintage' : ''}">${esc(p.badge || p.era)}</span>
          <button class="wish-btn ${wished ? 'active' : ''}" data-wish="${p.id}" aria-label="Save to wishlist">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="${wished ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>
          </button>
          <span class="rating-pill">${p.rating} <span class="star">★</span><span class="sep">|</span>${p.ratingCount}</span>
          <div class="quick-add-bar">
            <button class="quick-add-btn" data-quick-add="${p.id}">+ Quick Add</button>
          </div>
        </div>
        <div class="product-info">
          <div class="product-brand-row">
            <span class="product-brand">${esc(p.brand)}</span>
            <span class="product-genre-tag">${esc(p.genre)}</span>
          </div>
          <div class="product-name">${esc(p.name)}</div>
          <div class="product-price-row">
            <span class="price-now">${formatINR(p.price)}</span>
            <span class="price-mrp">${formatINR(p.mrp)}</span>
            <span class="price-off">(${off}% OFF)</span>
          </div>
          <div class="swatch-row">
            ${p.colors.map(c => `<span class="swatch-dot" title="${esc(c.name)}" style="background:${c.hex}"></span>`).join('')}
          </div>
        </div>
      </article>
    </div>
  `;
}

function wireProductCards(scope = appEl) {
  bindTiltCards(scope);
  scope.querySelectorAll('[data-product-link]').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-wish]') || e.target.closest('[data-quick-add]')) return;
      location.hash = `#/product/${card.dataset.productLink}`;
    });
  });
  scope.querySelectorAll('[data-wish]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.wish;
      const res = await api.toggleWishlist(id);
      await syncState();
      btn.classList.toggle('active', res.added);
      const svg = btn.querySelector('svg');
      if (svg) svg.setAttribute('fill', res.added ? 'currentColor' : 'none');
      toast(res.added ? 'Saved to your wishlist' : 'Removed from wishlist');
      if (location.hash.startsWith('#/wishlist')) renderWishlist();
    });
  });
  scope.querySelectorAll('[data-quick-add]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.quickAdd;
      const prod = PRODUCTS.find(x => x.id === id);
      if (!prod) return;
      await api.addToCart({ productId: id, size: prod.sizes[Math.min(2, prod.sizes.length - 1)], color: prod.colors[0].name, qty: 1 });
      await syncState();
      toast(`Added ${prod.name} to bag`);
    });
  });
}

// ==================== ROUTER ====================
function parseHash() {
  const raw = (location.hash || '#/').slice(1);
  const [pathPart, queryPart] = raw.split('?');
  const path = pathPart || '/';
  const params = new URLSearchParams(queryPart || '');
  return { path, params };
}

function highlightNav(path) {
  document.querySelectorAll('.nav-link').forEach(a => a.classList.remove('active'));
  if (path === '/men') document.querySelector('[data-nav="men"]')?.classList.add('active');
  else if (path === '/women') document.querySelector('[data-nav="women"]')?.classList.add('active');
  else if (path === '/genre/vintage') document.querySelector('[data-nav="vintage"]')?.classList.add('active');
  else if (path === '/genre/modern') document.querySelector('[data-nav="modern"]')?.classList.add('active');
  else if (path.startsWith('/shop')) document.querySelector('[data-nav="shop"]')?.classList.add('active');
  else if (path === '/about') document.querySelector('[data-nav="about"]')?.classList.add('active');
}

async function route() {
  if (heroTimer) { clearInterval(heroTimer); heroTimer = null; }
  const { path, params } = parseHash();
  highlightNav(path);
  document.getElementById('mobile-drawer')?.classList.remove('open');
  searchDrop?.classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'instant' });

  if (path === '/' || path === '') return renderHome();
  if (path === '/men') return renderShop({ gender: 'men', title: "Men's Collection", subtitle: '10 refined garments across modern, vintage, tailored, street & resort genres.' });
  if (path === '/women') return renderShop({ gender: 'women', title: "Women's Collection", subtitle: '10 curated silhouettes blending effortless minimalism with archive heritage.' });
  if (path.startsWith('/genre/')) {
    const slug = path.split('/')[2];
    const g = GENRES.find(x => x.slug === slug);
    if (g) return renderShop({ genre: slug, title: g.name, subtitle: g.tagline });
  }
  if (path === '/shop') {
    return renderShop({
      gender: params.get('gender') || 'all',
      genre: params.get('genre') || 'all',
      era: params.get('era') || 'all',
      q: params.get('q') || '',
      sort: params.get('sort') || 'featured',
      title: params.get('q') ? `Search: "${params.get('q')}"` : 'The Complete Edit',
      subtitle: 'Explore all 20 Men & Women pieces crafted in light beige tones.',
    });
  }
  if (path.startsWith('/product/')) return renderProduct(path.split('/')[2]);
  if (path === '/wishlist') return renderWishlist();
  if (path === '/bag') return renderBag();
  if (path === '/checkout') return renderCheckout();
  if (path === '/orders') return renderOrders();
  if (path === '/account') return renderAccount();
  if (path === '/about') return renderAbout();
  return renderHome();
}

// ==================== VIEW: HOME ====================
function renderHome() {
  const menTrending = PRODUCTS.filter(p => p.gender === 'men').slice(0, 4);
  const womenTrending = PRODUCTS.filter(p => p.gender === 'women').slice(0, 4);
  const vintageEdit = PRODUCTS.filter(p => p.era === 'Vintage').slice(0, 4);

  appEl.innerHTML = `
    <section class="hero-section">
      <div class="hero-track" id="hero-track">
        ${HERO_SLIDES.map(s => `
          <div class="hero-slide">
            <img class="hero-bg" src="${esc(s.image)}" alt="${esc(s.title)}" />
            <div class="hero-scrim"></div>
            <div class="hero-content">
              <span class="hero-eyebrow">${esc(s.eyebrow)}</span>
              <h1 class="hero-title">${esc(s.title)}</h1>
              <p class="hero-subtitle">${esc(s.subtitle)}</p>
              <div class="hero-ctas">
                <a href="${s.ctaPrimary.href}" class="btn btn-light">${esc(s.ctaPrimary.label)}</a>
                <a href="${s.ctaSecondary.href}" class="btn btn-outline" style="color:#FAF7F2;border-color:rgba(250,247,242,.65);">${esc(s.ctaSecondary.label)}</a>
              </div>
              <div class="hero-tag">${esc(s.tag)}</div>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="hero-dots">
        ${HERO_SLIDES.map((_, i) => `<button class="hero-dot ${i === 0 ? 'active' : ''}" data-slide="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}
      </div>
    </section>

    <section class="trust-strip">
      <div class="container">
        <div class="trust-grid">
          <div class="trust-item">
            <div class="trust-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg></div>
            <div><strong>Express Dispatch</strong><span>Free delivery above ₹1,999</span></div>
          </div>
          <div class="trust-item">
            <div class="trust-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg></div>
            <div><strong>14-Day Returns</strong><span>Effortless doorstep pickup</span></div>
          </div>
          <div class="trust-item">
            <div class="trust-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7l3-7z"/></svg></div>
            <div><strong>Natural Fibers</strong><span>Belgian linen, khadi &amp; wool</span></div>
          </div>
          <div class="trust-item">
            <div class="trust-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>
            <div><strong>Secure Checkout</strong><span>UPI, Cards, Netbanking &amp; COD</span></div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">Shop By Genre · 3D Showcase</p>
            <h2 class="section-title">Five Defining Aesthetics</h2>
          </div>
          <a href="#/shop" class="section-link">Explore All 20 Pieces</a>
        </div>
        <div class="genres-grid">
          ${GENRES.map(g => `
            <div class="tilt-stage">
              <a href="#/genre/${g.slug}" class="genre-card-3d" style="display:block;">
                <div class="card-glare"></div>
                <img src="${esc(g.coverImage)}" alt="${esc(g.name)}" loading="lazy" />
                <div class="genre-overlay">
                  <span class="genre-era-pill">${esc(g.era)}</span>
                  <h3>${esc(g.name)}</h3>
                  <p>${esc(g.tagline)}</p>
                </div>
              </a>
            </div>
          `).join('')}
        </div>
      </div>
    </section>

    <section class="section section-tinted">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">Men's Edit · 10 Pieces</p>
            <h2 class="section-title">Sculpted Neutrals for Him</h2>
          </div>
          <a href="#/men" class="section-link">View All Men</a>
        </div>
        <div class="products-grid">
          ${menTrending.map(productCardHTML).join('')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="split-grid">
          <a href="#/shop?era=Modern" class="split-card">
            <img src="assets/images/w-01.webp" alt="Modern Collection" loading="lazy" />
            <div class="split-overlay">
              <span>2027 Studio</span>
              <h3>Modern Form</h3>
              <p>Architectural draping, matte champagne satin, and relaxed tailored trousers engineered for contemporary minimalism.</p>
              <span class="btn btn-light btn-sm">Shop Modern</span>
            </div>
          </a>
          <a href="#/shop?era=Vintage" class="split-card">
            <img src="assets/images/w-03.webp" alt="Vintage Collection" loading="lazy" />
            <div class="split-overlay">
              <span>Heirloom Archive</span>
              <h3>Vintage Soul</h3>
              <p>Belted gabardine trenches, 8-wale corduroy coats, Edwardian lace, and handspun resort weaves.</p>
              <span class="btn btn-light btn-sm">Shop Vintage</span>
            </div>
          </a>
        </div>
      </div>
    </section>

    <section class="section section-tinted">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">Women's Edit · 10 Pieces</p>
            <h2 class="section-title">Effortless Poise for Her</h2>
          </div>
          <a href="#/women" class="section-link">View All Women</a>
        </div>
        <div class="products-grid">
          ${womenTrending.map(productCardHTML).join('')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">Collector Highlights</p>
            <h2 class="section-title">The Vintage &amp; Artisan Edit</h2>
          </div>
          <a href="#/shop?era=Vintage" class="section-link">Shop Archive</a>
        </div>
        <div class="products-grid">
          ${vintageEdit.map(productCardHTML).join('')}
        </div>
      </div>
    </section>
  `;

  // Hero slider controls
  const track = document.getElementById('hero-track');
  const dots = appEl.querySelectorAll('.hero-dot');
  const goTo = (idx) => {
    heroIndex = (idx + HERO_SLIDES.length) % HERO_SLIDES.length;
    track.style.transform = `translateX(-${heroIndex * 100}%)`;
    dots.forEach((d, i) => d.classList.toggle('active', i === heroIndex));
  };
  dots.forEach(d => d.addEventListener('click', () => goTo(Number(d.dataset.slide))));
  heroTimer = setInterval(() => goTo(heroIndex + 1), 5800);

  wireProductCards(appEl);
}

// ==================== VIEW: SHOP / FILTER ====================
async function renderShop(initial = {}) {
  const filters = {
    gender: initial.gender || 'all',
    genre: initial.genre || 'all',
    era: initial.era || 'all',
    size: 'all',
    maxPrice: 12000,
    minRating: 0,
    q: initial.q || '',
    sort: initial.sort || 'featured',
  };

  appEl.innerHTML = `
    <div class="container">
      <nav class="breadcrumb">
        <a href="#/">Home</a><span>/</span>
        <span>${esc(initial.title || 'Shop')}</span>
      </nav>
      <div class="shop-header">
        <div>
          <h1>${esc(initial.title || 'Shop All')}</h1>
          <div class="shop-count" id="shop-count">Loading collection…</div>
        </div>
        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
          <select id="sort-select" class="sort-select" aria-label="Sort products">
            <option value="featured" ${filters.sort === 'featured' ? 'selected' : ''}>Sort: Featured</option>
            <option value="price-asc" ${filters.sort === 'price-asc' ? 'selected' : ''}>Price: Low to High</option>
            <option value="price-desc" ${filters.sort === 'price-desc' ? 'selected' : ''}>Price: High to Low</option>
            <option value="rating" ${filters.sort === 'rating' ? 'selected' : ''}>Highest Rated</option>
            <option value="discount" ${filters.sort === 'discount' ? 'selected' : ''}>Biggest Discount</option>
          </select>
        </div>
      </div>

      <div class="shop-layout">
        <aside class="filter-sidebar">
          <div class="filter-head">
            <h3>Filters</h3>
            <button class="filter-clear" id="filter-clear">Clear All</button>
          </div>

          <div class="filter-group">
            <h4>Department</h4>
            ${['all', 'men', 'women'].map(g => `
              <label class="filter-option">
                <input type="radio" name="f-gender" value="${g}" ${filters.gender === g ? 'checked' : ''} />
                <span>${g === 'all' ? 'All Departments (20)' : (g === 'men' ? 'Men (10)' : 'Women (10)')}</span>
              </label>
            `).join('')}
          </div>

          <div class="filter-group">
            <h4>Genre</h4>
            ${[{slug:'all',name:'All Genres'}, ...GENRES].map(g => `
              <label class="filter-option">
                <input type="radio" name="f-genre" value="${g.slug}" ${filters.genre === g.slug ? 'checked' : ''} />
                <span>${esc(g.name)}</span>
              </label>
            `).join('')}
          </div>

          <div class="filter-group">
            <h4>Aesthetic Era</h4>
            ${['all', 'Modern', 'Vintage'].map(e => `
              <label class="filter-option">
                <input type="radio" name="f-era" value="${e}" ${filters.era.toLowerCase() === e.toLowerCase() ? 'checked' : ''} />
                <span>${e === 'all' ? 'Modern & Vintage' : e}</span>
              </label>
            `).join('')}
          </div>

          <div class="filter-group">
            <h4>Max Price: <span id="max-price-lbl">₹12,000</span></h4>
            <input type="range" class="range-input" id="f-price" min="2000" max="12000" step="500" value="12000" />
          </div>

          <div class="filter-group">
            <h4>Size</h4>
            <div class="size-chips">
              ${['XS','S','M','L','XL','XXL','30','32','34','40'].map(sz => `<button type="button" class="size-chip" data-f-size="${sz}">${sz}</button>`).join('')}
            </div>
          </div>

          <div class="filter-group">
            <h4>Minimum Rating</h4>
            <label class="filter-option"><input type="radio" name="f-rating" value="0" checked /><span>All Ratings</span></label>
            <label class="filter-option"><input type="radio" name="f-rating" value="4.6" /><span>4.6 ★ &amp; above</span></label>
            <label class="filter-option"><input type="radio" name="f-rating" value="4.8" /><span>4.8 ★ &amp; above</span></label>
          </div>
        </aside>

        <div>
          <div class="products-grid cols-3" id="shop-grid"></div>
        </div>
      </div>
    </div>
  `;

  async function refresh() {
    const res = await api.getProducts(filters);
    const grid = document.getElementById('shop-grid');
    document.getElementById('shop-count').textContent = `Showing ${res.total} curated piece${res.total === 1 ? '' : 's'}`;
    if (!res.products.length) {
      grid.style.gridTemplateColumns = '1fr';
      grid.innerHTML = `<div class="empty-state"><h2>No exact matches</h2><p>Try widening your price, genre, or size filters to explore the MERCY archive.</p><button class="btn btn-primary btn-sm" id="reset-empty">Reset Filters</button></div>`;
      document.getElementById('reset-empty')?.addEventListener('click', () => document.getElementById('filter-clear').click());
      return;
    }
    grid.style.gridTemplateColumns = '';
    grid.innerHTML = res.products.map(productCardHTML).join('');
    wireProductCards(grid);
  }

  appEl.querySelectorAll('input[name="f-gender"]').forEach(el => el.addEventListener('change', () => { filters.gender = el.value; refresh(); }));
  appEl.querySelectorAll('input[name="f-genre"]').forEach(el => el.addEventListener('change', () => { filters.genre = el.value; refresh(); }));
  appEl.querySelectorAll('input[name="f-era"]').forEach(el => el.addEventListener('change', () => { filters.era = el.value; refresh(); }));
  appEl.querySelectorAll('input[name="f-rating"]').forEach(el => el.addEventListener('change', () => { filters.minRating = Number(el.value); refresh(); }));
  document.getElementById('sort-select').addEventListener('change', (e) => { filters.sort = e.target.value; refresh(); });
  document.getElementById('f-price').addEventListener('input', (e) => {
    filters.maxPrice = Number(e.target.value);
    document.getElementById('max-price-lbl').textContent = formatINR(filters.maxPrice);
    refresh();
  });
  appEl.querySelectorAll('[data-f-size]').forEach(btn => btn.addEventListener('click', () => {
    const val = btn.dataset.fSize;
    if (filters.size === val) { filters.size = 'all'; btn.classList.remove('active'); }
    else {
      appEl.querySelectorAll('[data-f-size]').forEach(b => b.classList.remove('active'));
      filters.size = val;
      btn.classList.add('active');
    }
    refresh();
  }));
  document.getElementById('filter-clear').addEventListener('click', () => {
    filters.gender = 'all'; filters.genre = 'all'; filters.era = 'all'; filters.size = 'all'; filters.maxPrice = 12000; filters.minRating = 0; filters.q = '';
    location.hash = '#/shop';
    renderShop({});
  });

  await refresh();
}

// ==================== VIEW: PRODUCT DETAIL PAGE ====================
async function renderProduct(id) {
  let data;
  try { data = await api.getProductById(id); }
  catch {
    appEl.innerHTML = `<div class="container"><div class="empty-state"><h2>Piece not found</h2><p>This item may have left the current edit.</p><a href="#/shop" class="btn btn-primary">Back to Shop</a></div></div>`;
    return;
  }
  const { product: p, reviews, related } = data;
  const off = discountPercent(p.price, p.mrp);
  let selectedSize = p.sizes[Math.min(1, p.sizes.length - 1)];
  let selectedColor = p.colors[0].name;
  const wished = (appState.wishlist || []).includes(p.id);

  appEl.innerHTML = `
    <div class="container">
      <nav class="breadcrumb">
        <a href="#/">Home</a><span>/</span>
        <a href="#/${p.gender}">${p.gender === 'men' ? 'Men' : 'Women'}</a><span>/</span>
        <a href="#/genre/${p.genre}">${esc(p.genre)}</a><span>/</span>
        <span>${esc(p.name)}</span>
      </nav>

      <div class="pdp-grid">
        <div class="pdp-stage">
          <div class="pdp-card-3d" id="pdp-card-3d">
            <div class="card-glare"></div>
            <img src="${esc(p.image)}" alt="${esc(p.name)}" />
            <span class="product-badge ${p.era === 'Vintage' ? 'vintage' : ''}">${esc(p.era)} · ${esc(p.badge || p.genre)}</span>
            <span class="pdp-3d-hint">Drag to inspect 3D</span>
          </div>
          <div class="pdp-controls">
            <span>3D Tilt Angle</span>
            <input type="range" id="pdp-tilt-slider" min="-24" max="24" value="0" style="width:60%;accent-color:var(--accent);" />
            <span style="font-family:var(--font-mono);">${esc(p.sku)}</span>
          </div>
        </div>

        <div>
          <div class="pdp-brand">${esc(p.brand)} · ${esc(p.category)}</div>
          <h1 class="pdp-title">${esc(p.name)}</h1>
          <div class="pdp-rating-badge">
            <span style="color:var(--olive);">${p.rating} ★</span>
            <span style="color:var(--border-strong);">|</span>
            <span style="color:var(--ink-muted);font-weight:500;">${p.ratingCount} Verified Ratings</span>
          </div>

          <div class="pdp-price-box">
            <div class="pdp-price-line">
              <span class="pdp-price">${formatINR(p.price)}</span>
              <span class="pdp-mrp">MRP ${formatINR(p.mrp)}</span>
              <span class="pdp-off">(${off}% OFF)</span>
            </div>
            <div class="pdp-tax">Inclusive of all taxes · ${p.stock < 12 ? `Only ${p.stock} left in archive!` : 'In stock, ready to dispatch'}</div>
          </div>

          <p style="font-size:14.5px;color:var(--ink-soft);line-height:1.68;margin:0 0 8px;">${esc(p.description)}</p>

          <div class="pdp-label"><span>Select Shade</span><span style="color:var(--ink-muted);font-weight:500;" id="chosen-color-lbl">${esc(selectedColor)}</span></div>
          <div class="pdp-colors">
            ${p.colors.map((c, idx) => `
              <button class="pdp-color-btn ${idx === 0 ? 'active' : ''}" data-color="${esc(c.name)}">
                <span style="background:${c.hex}"></span>${esc(c.name)}
              </button>
            `).join('')}
          </div>

          <div class="pdp-label">
            <span>Select Size</span>
            <button class="size-guide-btn" id="open-size-guide">Size Guide</button>
          </div>
          <div class="pdp-sizes">
            ${p.sizes.map((s, idx) => `<button class="pdp-size-btn ${s === selectedSize ? 'active' : ''}" data-size="${s}">${s}</button>`).join('')}
          </div>

          <div class="pdp-actions">
            <button class="btn btn-primary" id="pdp-add-bag">Add to Bag</button>
            <button class="btn btn-outline" id="pdp-wish-btn">${wished ? '♥ Saved' : '♡ Wishlist'}</button>
          </div>

          <div class="pincode-box">
            <strong style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;">Delivery &amp; COD Checker</strong>
            <div class="pincode-row">
              <input type="text" id="pin-input" maxlength="6" placeholder="Enter 6-digit pincode (e.g. 160017)" />
              <button class="btn btn-outline btn-sm" id="pin-check-btn">Check</button>
            </div>
            <div class="pincode-result" id="pin-result"></div>
          </div>

          <div class="spec-card">
            <strong style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);">Garment Specifications</strong>
            <div class="spec-grid">
              <div class="spec-cell"><span>Fabric</span><strong>${esc(p.fabric)}</strong></div>
              <div class="spec-cell"><span>Fit</span><strong>${esc(p.fit)}</strong></div>
              <div class="spec-cell"><span>Genre / Era</span><strong>${esc(p.genre)} · ${esc(p.era)}</strong></div>
              <div class="spec-cell"><span>Care</span><strong>${esc(p.care)}</strong></div>
            </div>
            <ul style="margin:16px 0 0;padding-left:18px;font-size:13.5px;color:var(--ink-soft);">
              ${p.highlights.map(h => `<li style="margin:4px 0;">${esc(h)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>

      <section class="reviews-wrap">
        <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:36px;" class="pdp-reviews-grid">
          <div>
            <p class="section-eyebrow">Verified Feedback</p>
            <h2 class="section-title" style="margin-bottom:20px;">Customer Reviews (${reviews.length})</h2>
            <div id="reviews-list">
              ${reviews.length ? reviews.map(r => `
                <div class="review-card">
                  <div class="review-meta">
                    <span class="review-stars">${r.rating} ★</span>
                    <strong style="color:var(--ink);">${esc(r.author)}</strong>
                    <span>· ${esc(r.date)}</span>
                    ${r.verified ? '<span style="color:var(--olive);">✓ Verified Buyer</span>' : ''}
                  </div>
                  <strong style="font-size:14.5px;">${esc(r.title)}</strong>
                  <p style="margin:6px 0 0;font-size:13.5px;color:var(--ink-soft);">${esc(r.body)}</p>
                </div>
              `).join('') : `<p style="color:var(--ink-muted);">Be the first to share your thoughts on ${esc(p.name)}.</p>`}
            </div>
          </div>

          <form class="form-card" id="review-form" style="align-self:start;">
            <h3 style="font-family:var(--font-display);font-size:28px;margin:0 0 14px;">Write a Review</h3>
            <div class="field"><label>Your Name</label><input id="rev-author" placeholder="e.g. Kabir S." value="${esc(appState.user?.name || '')}" required /></div>
            <div class="field"><label>Rating</label><select id="rev-rating"><option value="5">5 — Exceptional</option><option value="4">4 — Great</option><option value="3">3 — Good</option></select></div>
            <div class="field"><label>Headline</label><input id="rev-title" placeholder="Fabric feel, fit, tone…" required /></div>
            <div class="field"><label>Review</label><textarea id="rev-body" rows="3" placeholder="Tell fellow shoppers about the drape and sizing." required></textarea></div>
            <button class="btn btn-primary btn-full" type="submit">Publish Review</button>
          </form>
        </div>
      </section>

      <section class="section">
        <div class="section-header">
          <div><p class="section-eyebrow">Curated Pairing</p><h2 class="section-title">You May Also Like</h2></div>
          <a href="#/shop" class="section-link">View All</a>
        </div>
        <div class="products-grid">${related.map(productCardHTML).join('')}</div>
      </section>
    </div>
  `;

  bindPDP3DStage(document.getElementById('pdp-card-3d'), document.getElementById('pdp-tilt-slider'));
  wireProductCards(appEl);

  appEl.querySelectorAll('[data-size]').forEach(btn => btn.addEventListener('click', () => {
    selectedSize = btn.dataset.size;
    appEl.querySelectorAll('[data-size]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }));
  appEl.querySelectorAll('[data-color]').forEach(btn => btn.addEventListener('click', () => {
    selectedColor = btn.dataset.color;
    document.getElementById('chosen-color-lbl').textContent = selectedColor;
    appEl.querySelectorAll('[data-color]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }));
  document.getElementById('open-size-guide').addEventListener('click', openSizeChart);
  document.getElementById('pdp-add-bag').addEventListener('click', async () => {
    await api.addToCart({ productId: p.id, size: selectedSize, color: selectedColor, qty: 1 });
    await syncState();
    toast(`Added ${p.name} (${selectedSize}) to bag`);
  });
  document.getElementById('pdp-wish-btn').addEventListener('click', async (e) => {
    const res = await api.toggleWishlist(p.id);
    await syncState();
    e.currentTarget.textContent = res.added ? '♥ Saved' : '♡ Wishlist';
    toast(res.added ? 'Added to wishlist' : 'Removed from wishlist');
  });
  document.getElementById('pin-check-btn').addEventListener('click', async () => {
    const out = document.getElementById('pin-result');
    try {
      const info = await api.checkPincode(document.getElementById('pin-input').value);
      out.style.color = 'var(--olive)';
      out.textContent = `✓ Express delivery to ${info.city} by ${info.eta}. Pay on delivery & ${info.freeReturnDays}-day returns available.`;
    } catch (err) {
      out.style.color = 'var(--danger)';
      out.textContent = err.message;
    }
  });
  document.getElementById('review-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.addReview({
        productId: p.id,
        author: document.getElementById('rev-author').value,
        rating: document.getElementById('rev-rating').value,
        title: document.getElementById('rev-title').value,
        body: document.getElementById('rev-body').value,
      });
      await syncState();
      toast('Review published. Thank you!');
      renderProduct(p.id);
    } catch (err) { toast(err.message); }
  });
}

// ==================== VIEW: WISHLIST ====================
async function renderWishlist() {
  await syncState();
  const items = PRODUCTS.filter(p => (appState.wishlist || []).includes(p.id));
  appEl.innerHTML = `
    <div class="container">
      <nav class="breadcrumb"><a href="#/">Home</a><span>/</span><span>Wishlist</span></nav>
      <div class="shop-header">
        <div><h1>Your Wishlist</h1><div class="shop-count">${items.length} saved piece${items.length === 1 ? '' : 's'}</div></div>
        <a href="#/shop" class="btn btn-outline btn-sm">Continue Shopping</a>
      </div>
      ${items.length
        ? `<div class="products-grid" style="padding:32px 0 80px;">${items.map(productCardHTML).join('')}</div>`
        : `<div class="empty-state"><h2>Nothing saved yet</h2><p>Tap the heart on any garment to curate your personal beige wardrobe.</p><a href="#/shop" class="btn btn-primary">Explore Collection</a></div>`}
    </div>
  `;
  wireProductCards(appEl);
}

// ==================== VIEW: SHOPPING BAG ====================
async function renderBag() {
  await syncState();
  const enriched = (appState.cart || []).map((ci, idx) => ({
    ...ci, idx, product: PRODUCTS.find(p => p.id === ci.productId)
  })).filter(x => x.product);

  if (!enriched.length) {
    appEl.innerHTML = `
      <div class="container">
        <div class="empty-state" style="margin:56px 0 80px;">
          <h2>Your bag is empty</h2>
          <p>Discover serene tailoring, vintage corduroys, and airy flax linen essentials.</p>
          <a href="#/shop" class="btn btn-primary">Shop Collection</a>
        </div>
      </div>`;
    return;
  }

  let totalMrp = 0, subtotal = 0;
  enriched.forEach(i => { totalMrp += i.product.mrp * i.qty; subtotal += i.product.price * i.qty; });
  const mrpDiscount = totalMrp - subtotal;
  const couponDisc = appState.appliedCoupon ? Math.min(appState.appliedCoupon.discountAmount || 0, subtotal) : 0;
  const delivery = subtotal >= 1999 ? 0 : 99;
  const total = Math.max(0, subtotal - couponDisc + delivery);

  appEl.innerHTML = `
    <div class="container">
      <nav class="breadcrumb"><a href="#/">Home</a><span>/</span><span>Shopping Bag</span></nav>
      <div class="shop-header">
        <div><h1>Shopping Bag</h1><div class="shop-count">${enriched.reduce((a,b)=>a+b.qty,0)} item(s) · Total ${formatINR(total)}</div></div>
        <a href="#/shop" class="btn btn-outline btn-sm">Add More Pieces</a>
      </div>

      <div class="bag-layout">
        <div>
          ${enriched.map(i => `
            <div class="bag-item">
              <a href="#/product/${i.product.id}"><img src="${esc(i.product.image)}" alt="${esc(i.product.name)}" /></a>
              <div class="bag-item-body">
                <div style="display:flex;justify-content:space-between;gap:12px;">
                  <div>
                    <div class="product-brand">${esc(i.product.brand)}</div>
                    <a href="#/product/${i.product.id}" style="font-size:16px;font-weight:600;">${esc(i.product.name)}</a>
                  </div>
                  <button data-remove="${i.idx}" style="background:none;border:none;font-size:20px;color:var(--ink-muted);cursor:pointer;" title="Remove">×</button>
                </div>
                <div style="font-size:12.5px;color:var(--ink-muted);">Shade: <strong>${esc(i.color)}</strong> &nbsp;·&nbsp; Size:
                  <select data-bag-size="${i.idx}" style="padding:2px 6px;border-radius:4px;border:1px solid var(--border-strong);background:var(--bg-canvas);font-weight:600;">
                    ${i.product.sizes.map(s => `<option value="${s}" ${s === i.size ? 'selected' : ''}>${s}</option>`).join('')}
                  </select>
                </div>
                <div class="bag-controls">
                  <div class="qty-stepper">
                    <button data-qty-dec="${i.idx}">−</button>
                    <span>${i.qty}</span>
                    <button data-qty-inc="${i.idx}">+</button>
                  </div>
                  <div style="margin-left:auto;text-align:right;">
                    <span class="price-now">${formatINR(i.product.price * i.qty)}</span>
                    <span class="price-mrp" style="margin-left:6px;">${formatINR(i.product.mrp * i.qty)}</span>
                  </div>
                </div>
              </div>
            </div>
          `).join('')}
        </div>

        <aside class="summary-card">
          <h3 style="margin:0 0 12px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);">Apply Coupon</h3>
          ${appState.appliedCoupon ? `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:var(--olive-tint);border-radius:8px;margin-bottom:14px;">
              <div><strong style="font-family:var(--font-mono);color:var(--olive);">${esc(appState.appliedCoupon.code)}</strong><div style="font-size:12px;color:var(--ink-soft);">Saved ${formatINR(couponDisc)}</div></div>
              <button id="remove-coupon" style="background:none;border:none;color:var(--danger);font-weight:700;cursor:pointer;font-size:12px;">REMOVE</button>
            </div>
          ` : `
            <div style="display:flex;gap:8px;">
              <input id="coupon-input" placeholder="Enter code (e.g. MERCY15)" style="flex:1;padding:10px 12px;border:1px solid var(--border-strong);border-radius:8px;background:var(--bg-canvas);font-family:var(--font-mono);font-size:12.5px;text-transform:uppercase;" />
              <button class="btn btn-outline btn-sm" id="apply-coupon-btn">Apply</button>
            </div>
            <div class="coupon-list">
              ${COUPONS.map(c => `<button class="coupon-chip" data-pick-coupon="${c.code}" title="${esc(c.description)}">${c.code}</button>`).join('')}
            </div>
          `}

          <h3 style="margin:22px 0 10px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-muted);">Price Details</h3>
          <div class="summary-row"><span>Total MRP</span><span>${formatINR(totalMrp)}</span></div>
          <div class="summary-row save"><span>Discount on MRP</span><span>−${formatINR(mrpDiscount)}</span></div>
          ${couponDisc ? `<div class="summary-row save"><span>Coupon (${esc(appState.appliedCoupon.code)})</span><span>−${formatINR(couponDisc)}</span></div>` : ''}
          <div class="summary-row"><span>Express Delivery</span><span>${delivery === 0 ? '<strong style="color:var(--olive);">FREE</strong>' : formatINR(delivery)}</span></div>
          <div class="summary-row total"><span>Total Amount</span><span>${formatINR(total)}</span></div>
          <div style="font-size:12px;color:var(--olive);font-weight:600;margin:8px 0 18px;">You save ${formatINR(mrpDiscount + couponDisc)} on this order</div>
          <a href="#/checkout" class="btn btn-primary btn-full">Proceed to Checkout</a>
        </aside>
      </div>
    </div>
  `;

  appEl.querySelectorAll('[data-qty-inc]').forEach(b => b.addEventListener('click', async () => {
    const idx = Number(b.dataset.qtyInc);
    await api.updateCartItem({ index: idx, qty: enriched.find(x => x.idx === idx).qty + 1 });
    renderBag();
  }));
  appEl.querySelectorAll('[data-qty-dec]').forEach(b => b.addEventListener('click', async () => {
    const idx = Number(b.dataset.qtyDec);
    await api.updateCartItem({ index: idx, qty: enriched.find(x => x.idx === idx).qty - 1 });
    renderBag();
  }));
  appEl.querySelectorAll('[data-bag-size]').forEach(s => s.addEventListener('change', async () => {
    await api.updateCartItem({ index: Number(s.dataset.bagSize), size: s.value });
    toast('Updated size');
  }));
  appEl.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', async () => {
    await api.removeCartItem(Number(b.dataset.remove));
    toast('Removed item from bag');
    renderBag();
  }));
  document.getElementById('apply-coupon-btn')?.addEventListener('click', async () => {
    try {
      const code = document.getElementById('coupon-input').value;
      const res = await api.applyCoupon(code, subtotal);
      toast(`Applied ${res.coupon.code} — Saved ${formatINR(res.coupon.discountAmount)}`);
      renderBag();
    } catch (err) { toast(err.message); }
  });
  appEl.querySelectorAll('[data-pick-coupon]').forEach(c => c.addEventListener('click', async () => {
    try {
      const res = await api.applyCoupon(c.dataset.pickCoupon, subtotal);
      toast(`Applied ${res.coupon.code} — Saved ${formatINR(res.coupon.discountAmount)}`);
      renderBag();
    } catch (err) { toast(err.message); }
  }));
  document.getElementById('remove-coupon')?.addEventListener('click', async () => {
    await api.removeCoupon();
    toast('Coupon removed');
    renderBag();
  });
}

// ==================== VIEW: CHECKOUT ====================
async function renderCheckout() {
  await syncState();
  const enriched = (appState.cart || []).map(ci => ({ ...ci, product: PRODUCTS.find(p => p.id === ci.productId) })).filter(x => x.product);
  if (!enriched.length) { location.hash = '#/bag'; return; }
  let subtotal = 0, totalMrp = 0;
  enriched.forEach(i => { subtotal += i.product.price * i.qty; totalMrp += i.product.mrp * i.qty; });
  const couponDisc = appState.appliedCoupon ? Math.min(appState.appliedCoupon.discountAmount || 0, subtotal) : 0;
  const delivery = subtotal >= 1999 ? 0 : 99;
  const total = Math.max(0, subtotal - couponDisc + delivery);
  const savedAddr = (appState.addresses || [])[0] || {};

  appEl.innerHTML = `
    <div class="container">
      <nav class="breadcrumb"><a href="#/">Home</a><span>/</span><a href="#/bag">Bag</a><span>/</span><span>Checkout</span></nav>
      <div class="shop-header"><div><h1>Express Checkout</h1><div class="shop-count">Complete your MERCY order</div></div></div>
      <form id="checkout-form" class="bag-layout">
        <div>
          <div class="form-card" style="margin-bottom:20px;">
            <h3 style="font-family:var(--font-display);font-size:28px;margin:0 0 16px;">1. Delivery Address</h3>
            <div class="field-row">
              <div class="field"><label>Full Name</label><input id="ck-name" value="${esc(appState.user?.name || savedAddr.fullName || '')}" required /></div>
              <div class="field"><label>Mobile Number</label><input id="ck-phone" value="${esc(savedAddr.phone || '')}" pattern="\\d{10}" placeholder="10-digit number" required /></div>
            </div>
            <div class="field"><label>Street Address / Flat / Landmark</label><input id="ck-line1" value="${esc(savedAddr.line1 || '')}" required /></div>
            <div class="field-row">
              <div class="field"><label>City</label><input id="ck-city" value="${esc(savedAddr.city || '')}" required /></div>
              <div class="field"><label>Pincode</label><input id="ck-pin" value="${esc(savedAddr.pincode || '')}" pattern="\\d{6}" placeholder="6-digit pincode" required /></div>
            </div>
          </div>

          <div class="form-card">
            <h3 style="font-family:var(--font-display);font-size:28px;margin:0 0 16px;">2. Payment Method</h3>
            ${[
              { v: 'UPI', label: 'UPI (GPay / PhonePe / Paytm) — Instant Demo Confirmation' },
              { v: 'Credit / Debit Card', label: 'Visa / Mastercard / RuPay' },
              { v: 'Netbanking', label: 'Major Indian Banks' },
              { v: 'Cash on Delivery', label: 'Pay on Delivery (Cash / UPI at doorstep)' },
            ].map((pm, idx) => `
              <label class="filter-option" style="padding:12px 14px;border:1px solid var(--border);border-radius:10px;margin-bottom:10px;background:var(--bg-canvas);">
                <input type="radio" name="ck-pay" value="${pm.v}" ${idx === 0 ? 'checked' : ''} />
                <span><strong>${pm.v}</strong> — <span style="color:var(--ink-muted);font-size:12.5px;">${pm.label}</span></span>
              </label>
            `).join('')}
          </div>
        </div>

        <aside class="summary-card">
          <h3 style="margin:0 0 12px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);">Order Summary (${enriched.reduce((a,b)=>a+b.qty,0)})</h3>
          ${enriched.map(i => `
            <div style="display:flex;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--bg-surface);">
              <img src="${esc(i.product.image)}" alt="" style="width:48px;height:62px;object-fit:cover;border-radius:6px;" />
              <div style="flex:1;font-size:12.5px;"><strong>${esc(i.product.name)}</strong><div style="color:var(--ink-muted);">Size ${esc(i.size)} · Qty ${i.qty}</div></div>
              <div style="font-size:13px;font-weight:700;">${formatINR(i.product.price * i.qty)}</div>
            </div>
          `).join('')}
          <div class="summary-row" style="margin-top:12px;"><span>Subtotal</span><span>${formatINR(subtotal)}</span></div>
          ${couponDisc ? `<div class="summary-row save"><span>Coupon Savings</span><span>−${formatINR(couponDisc)}</span></div>` : ''}
          <div class="summary-row"><span>Delivery</span><span>${delivery === 0 ? 'FREE' : formatINR(delivery)}</span></div>
          <div class="summary-row total"><span>Payable</span><span>${formatINR(total)}</span></div>
          <button type="submit" class="btn btn-primary btn-full" style="margin-top:18px;">Place Order · ${formatINR(total)}</button>
          <p style="font-size:11.5px;color:var(--ink-muted);text-align:center;margin:10px 0 0;">Demo checkout — no real money is charged.</p>
        </aside>
      </form>
    </div>
  `;

  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const address = {
      fullName: document.getElementById('ck-name').value.trim(),
      phone: document.getElementById('ck-phone').value.trim(),
      line1: document.getElementById('ck-line1').value.trim(),
      city: document.getElementById('ck-city').value.trim(),
      pincode: document.getElementById('ck-pin').value.trim(),
    };
    const paymentMethod = appEl.querySelector('input[name="ck-pay"]:checked').value;
    try {
      const { order } = await api.placeOrder({ address, paymentMethod });
      await syncState();
      toast(`Order ${order.id} confirmed!`);
      location.hash = '#/orders';
    } catch (err) { toast(err.message); }
  });
}

// ==================== VIEW: ORDERS ====================
async function renderOrders() {
  await syncState();
  const orders = appState.orders || [];
  const steps = ['Placed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];
  appEl.innerHTML = `
    <div class="container">
      <nav class="breadcrumb"><a href="#/">Home</a><span>/</span><span>My Orders</span></nav>
      <div class="shop-header"><div><h1>My Orders</h1><div class="shop-count">${orders.length} order${orders.length === 1 ? '' : 's'}</div></div></div>
      <div style="padding:28px 0 80px;">
        ${orders.length ? orders.map(o => `
          <div class="order-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
              <div>
                <span style="font-family:var(--font-mono);font-size:12px;color:var(--accent);font-weight:600;">${esc(o.id)}</span>
                <div style="font-size:12.5px;color:var(--ink-muted);">${new Date(o.createdAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })} · ${esc(o.paymentMethod)}</div>
              </div>
              <div style="display:flex;align-items:center;gap:12px;">
                <span style="padding:5px 12px;border-radius:999px;font-size:11.5px;font-weight:700;background:${o.status==='Cancelled' ? '#FDECEC' : 'var(--olive-tint)'};color:${o.status==='Cancelled' ? 'var(--danger)' : 'var(--olive)'};">${esc(o.status)}</span>
                <strong>${formatINR(o.total)}</strong>
                ${o.status !== 'Cancelled' && o.step < 3 ? `<button class="btn btn-outline btn-sm" data-cancel-order="${esc(o.id)}">Cancel</button>` : ''}
              </div>
            </div>
            ${o.status !== 'Cancelled' ? `
              <div class="timeline">
                ${steps.map((s, idx) => `<div class="tl-step ${idx < o.step ? 'done' : ''}"><div class="tl-dot"></div>${s}</div>`).join('')}
              </div>
            ` : ''}
            <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:14px;padding-top:14px;border-top:1px solid var(--bg-surface);">
              ${o.items.map(i => `
                <a href="#/product/${i.productId}" style="display:flex;gap:12px;align-items:center;min-width:240px;">
                  <img src="${esc(i.image)}" alt="" style="width:54px;height:70px;object-fit:cover;border-radius:6px;" />
                  <div style="font-size:12.5px;"><strong>${esc(i.name)}</strong><div style="color:var(--ink-muted);">Size ${esc(i.size)} · Qty ${i.qty} · ${formatINR(i.price)}</div></div>
                </a>
              `).join('')}
            </div>
          </div>
        `).join('') : `<div class="empty-state"><h2>No orders yet</h2><p>Place your first order to track live dispatch updates here.</p><a href="#/shop" class="btn btn-primary">Shop Collection</a></div>`}
      </div>
    </div>
  `;
  appEl.querySelectorAll('[data-cancel-order]').forEach(btn => btn.addEventListener('click', async () => {
    await api.cancelOrder(btn.dataset.cancelOrder);
    toast('Order cancelled');
    renderOrders();
  }));
}

// ==================== VIEW: ACCOUNT ====================
async function renderAccount() {
  await syncState();
  if (appState.user) {
    appEl.innerHTML = `
      <div class="container">
        <nav class="breadcrumb"><a href="#/">Home</a><span>/</span><span>Profile</span></nav>
        <div class="shop-header">
          <div><h1>Welcome, ${esc(appState.user.name)}</h1><div class="shop-count">${esc(appState.user.email)} · ${esc(appState.user.tier)}</div></div>
          <button class="btn btn-outline btn-sm" id="logout-btn">Sign Out</button>
        </div>
        <div class="split-grid" style="padding:32px 0 80px;">
          <div class="form-card">
            <h3 style="font-family:var(--font-display);font-size:28px;margin:0 0 12px;">Member Quick Links</h3>
            <div style="display:grid;gap:10px;">
              <a href="#/orders" class="btn btn-outline btn-full" style="justify-content:space-between;"><span>Orders &amp; Tracking</span><span>${appState.orders.length} →</span></a>
              <a href="#/wishlist" class="btn btn-outline btn-full" style="justify-content:space-between;"><span>Saved Wishlist</span><span>${appState.wishlist.length} →</span></a>
              <a href="#/bag" class="btn btn-outline btn-full" style="justify-content:space-between;"><span>Shopping Bag</span><span>${appState.cart.reduce((a,b)=>a+b.qty,0)} →</span></a>
            </div>
          </div>
          <div class="form-card">
            <h3 style="font-family:var(--font-display);font-size:28px;margin:0 0 12px;">Saved Addresses</h3>
            ${(appState.addresses || []).map(a => `
              <div style="padding:12px;border:1px solid var(--border);border-radius:10px;margin-bottom:10px;font-size:13.5px;">
                <strong>${esc(a.fullName)}</strong><br/>
                <span style="color:var(--ink-soft);">${esc(a.line1)}, ${esc(a.city)} — ${esc(a.pincode)}</span><br/>
                <span style="color:var(--ink-muted);">Phone: ${esc(a.phone)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>`;
    document.getElementById('logout-btn').addEventListener('click', async () => {
      await api.logout();
      await syncState();
      toast('Signed out');
      renderAccount();
    });
    return;
  }

  appEl.innerHTML = `
    <div class="container">
      <nav class="breadcrumb"><a href="#/">Home</a><span>/</span><span>Account</span></nav>
      <div class="split-grid" style="padding:28px 0 80px;">
        <form class="form-card" id="login-form">
          <p class="section-eyebrow">Existing Member</p>
          <h2 style="font-family:var(--font-display);font-size:36px;margin:0 0 16px;">Sign In</h2>
          <div class="field"><label>Email</label><input id="li-email" type="email" value="demo@mercy.in" required /></div>
          <div class="field"><label>Password</label><input id="li-pass" type="password" value="mercy2027" required /></div>
          <button class="btn btn-primary btn-full" type="submit">Sign In</button>
          <p style="font-size:12px;color:var(--ink-muted);margin:12px 0 0;">Demo credentials pre-filled: <code>demo@mercy.in</code> / <code>mercy2027</code></p>
        </form>
        <form class="form-card" id="reg-form">
          <p class="section-eyebrow">New to MERCY</p>
          <h2 style="font-family:var(--font-display);font-size:36px;margin:0 0 16px;">Create Account</h2>
          <div class="field"><label>Full Name</label><input id="rg-name" placeholder="Your name" required /></div>
          <div class="field"><label>Email</label><input id="rg-email" type="email" placeholder="you@example.com" required /></div>
          <div class="field"><label>Password</label><input id="rg-pass" type="password" minlength="6" placeholder="Min 6 characters" required /></div>
          <button class="btn btn-accent btn-full" type="submit">Join MERCY</button>
        </form>
      </div>
    </div>
  `;

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.login({ email: document.getElementById('li-email').value, password: document.getElementById('li-pass').value });
      await syncState();
      toast('Welcome back to MERCY');
      renderAccount();
    } catch (err) { toast(err.message); }
  });
  document.getElementById('reg-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.register({ name: document.getElementById('rg-name').value, email: document.getElementById('rg-email').value, password: document.getElementById('rg-pass').value });
      await syncState();
      toast('Account created! Welcome to MERCY.');
      renderAccount();
    } catch (err) { toast(err.message); }
  });
}

// ==================== VIEW: ATELIER / ABOUT ====================
function renderAbout() {
  appEl.innerHTML = `
    <div class="container" style="padding:40px 28px 80px;">
      <p class="section-eyebrow">Our Philosophy</p>
      <h1 style="font-family:var(--font-display);font-size:clamp(42px,5vw,68px);line-height:1;margin:0 0 20px;">Born from stillness.<br/>Tailored in light beige.</h1>
      <p style="max-width:680px;font-size:16.5px;color:var(--ink-soft);line-height:1.72;">MERCY bridges modern architectural silhouettes with nostalgic 1970s archive tailoring. Every garment is dyed exclusively across a quiet palette of alabaster, cream, oatmeal, warm sand, and deep espresso — engineered to pair effortlessly across seasons.</p>
      <div class="split-grid" style="margin-top:44px;">
        <div class="form-card">
          <p class="section-eyebrow">Craft &amp; Provenance</p>
          <h3 style="font-family:var(--font-display);font-size:30px;margin:0 0 10px;">Natural Fibers Only</h3>
          <p style="color:var(--ink-soft);font-size:14.5px;line-height:1.65;">Belgian flax linen, handspun North Indian khadi, Italian virgin wool hopsack, and heavyweight 420 GSM organic loopback fleece — chosen to age with softness rather than trend fatigue.</p>
        </div>
        <div class="form-card">
          <p class="section-eyebrow">Technical Architecture</p>
          <h3 style="font-family:var(--font-display);font-size:30px;margin:0 0 10px;">Dual-Mode Full-Stack Store</h3>
          <p style="color:var(--ink-soft);font-size:14.5px;line-height:1.65;">Runs seamlessly as a static SPA on GitHub Pages with persistent local backend state, and connects automatically to the bundled Python REST API (<code>server/app.py</code>) when run locally.</p>
        </div>
      </div>
      <div style="margin-top:36px;"><a href="#/shop" class="btn btn-primary">Explore the 20-Piece Archive</a></div>
    </div>
  `;
}

// ==================== GLOBAL HEADER INTERACTIONS ====================
searchInput?.addEventListener('input', () => {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) { searchDrop.classList.remove('open'); return; }
  const matches = PRODUCTS.filter(p =>
    p.name.toLowerCase().includes(q) || p.genre.includes(q) || p.gender.includes(q) || p.era.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
  ).slice(0, 5);
  searchDrop.innerHTML = matches.length
    ? matches.map(p => `
        <a href="#/product/${p.id}" class="search-item">
          <img src="${esc(p.image)}" alt="" />
          <div><div class="search-item-title">${esc(p.name)}</div><div class="search-item-meta">${esc(p.brand)} · ${formatINR(p.price)}</div></div>
        </a>`).join('')
    : `<div style="padding:14px;font-size:13px;color:var(--ink-muted);">No matches for "${esc(q)}"</div>`;
  searchDrop.classList.add('open');
});
searchInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && searchInput.value.trim()) {
    location.hash = `#/shop?q=${encodeURIComponent(searchInput.value.trim())}`;
    searchDrop.classList.remove('open');
  }
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.header-search')) searchDrop?.classList.remove('open');
});

document.getElementById('mobile-menu-btn')?.addEventListener('click', () => document.getElementById('mobile-drawer').classList.add('open'));
document.getElementById('mobile-close-btn')?.addEventListener('click', () => document.getElementById('mobile-drawer').classList.remove('open'));
document.getElementById('newsletter-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const em = document.getElementById('newsletter-email').value.trim();
  await api.subscribeNewsletter(em);
  document.getElementById('newsletter-email').value = '';
  toast('Subscribed to the MERCY Journal');
});

window.addEventListener('hashchange', route);

// ==================== BOOT ====================
(async function init() {
  const mode = await api.getMode();
  if (statusEl) {
    statusEl.innerHTML = mode === 'rest'
      ? '<span class="live-dot"></span> Python REST API Live'
      : '<span class="live-dot"></span> Live Storefront Engine';
  }
  await syncState();
  await route();
})();
