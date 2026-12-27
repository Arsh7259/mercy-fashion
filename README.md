# MERCY — Modern & Vintage Fashion House

A full-featured e-commerce web application inspired by Myntra's shopping experience, crafted in **light beige shades, tones, and tints** (alabaster, cream, oatmeal, warm sand, espresso ink, and burnished bronze) with **interactive 3D perspective product cards**.

## Features

- **Editorial Light-Beige Design System** — `Cormorant Garamond` display serif + `Plus Jakarta Sans` UI sans + `DM Mono` metadata.
- **3D Interactive Card Space** — Every product card, genre showcase card, and PDP product stage reacts in real-time CSS 3D perspective (`rotateX`/`rotateY`/`translateZ`) with cursor-tracking warm specular glare and spring reset (respects `prefers-reduced-motion`).
- **20 Curated Garments (10 Men + 10 Women)** across **5 Genres** (`Modern Minimal`, `Vintage Heritage`, `Tailored Studio`, `Street & Utility`, `Resort & Artisan`).
- **Complete Hash-Routed Storefront:**
  - `#/` — Editorial Home (Hero slider, 5 Genre 3D cards, Men's & Women's edits, Modern vs Vintage split)
  - `#/shop`, `#/men`, `#/women`, `#/genre/:slug` — Multi-filter catalog (gender, genre, era, size, price slider, rating, sort & live search)
  - `#/product/:id` — Product Detail Page with draggable 3D card stage, color swatches, size selector & size guide modal, pincode delivery estimator, specs, verified reviews & review submission
  - `#/wishlist` — Saved items with one-click heart toggle & move to bag
  - `#/bag` — Quantity steppers, size switcher, coupon engine (`MERCY15`, `VINTAGE500`, `FIRSTORDER`, `FESTIVE20`), Myntra-style price breakdown
  - `#/checkout` — Address form, payment selection (UPI / Card / Netbanking / COD), order confirmation
  - `#/orders` — Order history with 5-stage dispatch tracker timeline & cancel option
  - `#/account` — Sign in / Create account (demo: `demo@mercy.in` / `mercy2027`), saved addresses
  - `#/about` — Brand story & dual-backend architecture overview
- **Dual-Mode Backend:**
  - **GitHub Pages (Live Static Hosting):** Seamless persistent `localStorage` REST emulator (`assets/js/api.js`).
  - **Local Real REST API:** Zero-dependency Python server (`server/app.py`) serving JSON endpoints (`/api/products`, `/api/cart`, `/api/wishlist/toggle`, `/api/coupons/apply`, `/api/orders`, `/api/reviews`, `/api/pincode/:code`, `/api/auth/*`) persisted to `server/data.json` with PBKDF2-SHA256 salted password hashes.

## Run Locally

### Static Preview
```bash
python -m http.server 8080
```
Open `http://localhost:8080`.

### With Python REST Backend
```bash
python server/app.py
```
Open `http://localhost:8080`. The footer status pill automatically switches to **`Python REST API Live`**.

## Coupon Codes (Demo)
- `MERCY15` — 15% off above ₹2,499
- `VINTAGE500` — Flat ₹500 off above ₹3,499
- `FIRSTORDER` — 20% off above ₹1,499
- `FESTIVE20` — Flat ₹800 off above ₹6,000
