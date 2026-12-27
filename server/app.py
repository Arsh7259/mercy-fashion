#!/usr/bin/env python3
"""
MERCY Fashion — Lightweight Zero-Dependency REST Backend & Static Server
Run locally with: python server/app.py
Serves frontend on http://localhost:8080 and real JSON REST API on /api/*
Persists state to server/data.json with PBKDF2-SHA256 salted password hashes.
"""

import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
from datetime import datetime, timedelta
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json")
CATALOG_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "catalog.json")

COUPONS = [
    {"code": "MERCY15", "description": "15% off on orders above ₹2,499", "type": "percent", "value": 15, "minOrder": 2499, "maxDiscount": 1500},
    {"code": "VINTAGE500", "description": "Flat ₹500 off on orders above ₹3,499", "type": "flat", "value": 500, "minOrder": 3499, "maxDiscount": 500},
    {"code": "FIRSTORDER", "description": "20% off your first MERCY order", "type": "percent", "value": 20, "minOrder": 1499, "maxDiscount": 2000},
    {"code": "FESTIVE20", "description": "Flat ₹800 off on orders above ₹6,000", "type": "flat", "value": 800, "minOrder": 6000, "maxDiscount": 800},
]

PINCODE_MAP = {
    "11": {"city": "New Delhi / NCR", "days": 2},
    "14": {"city": "Punjab (Sangrur / Ludhiana / Amritsar)", "days": 3},
    "16": {"city": "Chandigarh", "days": 2},
    "40": {"city": "Mumbai Metropolitan", "days": 2},
    "41": {"city": "Pune", "days": 3},
    "56": {"city": "Bengaluru", "days": 2},
    "50": {"city": "Hyderabad", "days": 3},
    "60": {"city": "Chennai", "days": 3},
    "70": {"city": "Kolkata", "days": 3},
    "30": {"city": "Jaipur", "days": 3},
}


def hash_password(password: str, salt: str = None) -> str:
    salt = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, digest = stored.split("$", 1)
        calc = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()
        return hmac.compare_digest(calc, digest)
    except Exception:
        return False


def load_catalog():
    if os.path.exists(CATALOG_FILE):
        with open(CATALOG_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return {"products": [], "genres": []}


def load_state():
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    seed = {
        "user": None,
        "users": [],
        "cart": [{"productId": "m-01", "size": "L", "color": "Oatmeal", "qty": 1}],
        "wishlist": ["w-01", "m-03"],
        "appliedCoupon": None,
        "orders": [],
        "reviews": [],
        "addresses": [],
        "newsletter": [],
    }
    save_state(seed)
    return seed


def save_state(state):
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=2, ensure_ascii=False)


class MercyHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length else b"{}"
        return json.loads(raw.decode("utf-8"))

    def do_OPTIONS(self):
        self.send_json(200, {"ok": True})

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == "/api/health":
            return self.send_json(200, {"ok": True, "service": "MERCY REST API", "version": "1.0"})

        if path == "/api/products":
            cat = load_catalog()
            items = list(cat["products"])
            gender = qs.get("gender", [None])[0]
            if gender and gender != "all":
                items = [p for p in items if p["gender"] == gender]
            genre = qs.get("genre", [None])[0]
            if genre and genre != "all":
                gset = set(genre.split(","))
                items = [p for p in items if p["genre"] in gset]
            era = qs.get("era", [None])[0]
            if era and era != "all":
                items = [p for p in items if p["era"].lower() == era.lower()]
            q = qs.get("q", [None])[0]
            if q:
                term = q.lower().strip()
                items = [p for p in items if term in json.dumps(p).lower()]
            sort = qs.get("sort", [None])[0]
            if sort == "price-asc":
                items.sort(key=lambda p: p["price"])
            elif sort == "price-desc":
                items.sort(key=lambda p: -p["price"])
            elif sort == "rating":
                items.sort(key=lambda p: -p["rating"])
            elif sort == "discount":
                items.sort(key=lambda p: -((p["mrp"] - p["price"]) / p["mrp"]))
            return self.send_json(200, {"products": items, "total": len(items), "genres": cat["genres"]})

        if path.startswith("/api/products/"):
            pid = path.split("/")[-1]
            cat = load_catalog()
            st = load_state()
            prod = next((p for p in cat["products"] if p["id"] == pid), None)
            if not prod:
                return self.send_json(404, {"error": "Product not found"})
            reviews = [r for r in st["reviews"] if r["productId"] == pid]
            related = [p for p in cat["products"] if p["id"] != pid and (p["genre"] == prod["genre"] or p["gender"] == prod["gender"])][:4]
            return self.send_json(200, {"product": prod, "reviews": reviews, "related": related})

        if path == "/api/state":
            st = load_state()
            safe = {k: v for k, v in st.items() if k != "users"}
            return self.send_json(200, safe)

        if path.startswith("/api/pincode/"):
            code = path.split("/")[-1]
            if not re.match(r"^\d{6}$", code):
                return self.send_json(400, {"error": "Enter a valid 6-digit Indian pincode."})
            match = PINCODE_MAP.get(code[:2], {"city": "India Standard Zone", "days": 4})
            eta = (datetime.now() + timedelta(days=match["days"])).strftime("%a, %d %b")
            return self.send_json(200, {"pincode": code, "serviceable": True, "city": match["city"], "days": match["days"], "eta": eta, "cod": True, "freeReturnDays": 14})

        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        body = self.read_json()
        st = load_state()

        if path == "/api/cart":
            pid = body.get("productId")
            size = body.get("size", "M")
            color = body.get("color", "Oatmeal")
            qty = int(body.get("qty", 1))
            existing = next((i for i in st["cart"] if i["productId"] == pid and i["size"] == size and i["color"] == color), None)
            if existing:
                existing["qty"] = min(10, existing["qty"] + qty)
            else:
                st["cart"].append({"productId": pid, "size": size, "color": color, "qty": qty})
            save_state(st)
            return self.send_json(200, {"cart": st["cart"]})

        if path == "/api/wishlist/toggle":
            pid = body.get("productId")
            added = pid not in st["wishlist"]
            if added:
                st["wishlist"].insert(0, pid)
            else:
                st["wishlist"].remove(pid)
            save_state(st)
            return self.send_json(200, {"wishlist": st["wishlist"], "added": added})

        if path == "/api/coupons/apply":
            code = str(body.get("code", "")).strip().upper()
            subtotal = int(body.get("subtotal", 0))
            c = next((x for x in COUPONS if x["code"] == code), None)
            if not c:
                return self.send_json(400, {"error": "Invalid coupon code. Try MERCY15, VINTAGE500, or FIRSTORDER."})
            if subtotal < c["minOrder"]:
                return self.send_json(400, {"error": f"Add ₹{c['minOrder'] - subtotal} more to unlock {code}."})
            disc = min(c["maxDiscount"], round(subtotal * c["value"] / 100)) if c["type"] == "percent" else c["value"]
            st["appliedCoupon"] = {**c, "discountAmount": disc}
            save_state(st)
            return self.send_json(200, {"coupon": st["appliedCoupon"]})

        if path == "/api/reviews":
            rev = {
                "id": f"rev-{int(datetime.now().timestamp() * 1000)}",
                "productId": body.get("productId"),
                "author": str(body.get("author", "MERCY Member")).strip() or "MERCY Member",
                "rating": int(body.get("rating", 5)),
                "date": datetime.now().strftime("%d %b %Y"),
                "title": str(body.get("title", "")).strip(),
                "body": str(body.get("body", "")).strip(),
                "verified": True,
            }
            st["reviews"].insert(0, rev)
            save_state(st)
            return self.send_json(201, {"review": rev})

        if path == "/api/orders":
            cat = load_catalog()
            if not st["cart"]:
                return self.send_json(400, {"error": "Your shopping bag is empty."})
            total_mrp = 0
            subtotal = 0
            items = []
            for ci in st["cart"]:
                p = next((x for x in cat["products"] if x["id"] == ci["productId"]), None)
                if not p:
                    continue
                total_mrp += p["mrp"] * ci["qty"]
                subtotal += p["price"] * ci["qty"]
                items.append({"productId": p["id"], "name": p["name"], "size": ci["size"], "color": ci["color"], "qty": ci["qty"], "price": p["price"], "mrp": p["mrp"], "image": p["image"]})
            coupon_disc = st["appliedCoupon"]["discountAmount"] if st.get("appliedCoupon") else 0
            delivery_fee = 0 if subtotal >= 1999 else 99
            order = {
                "id": f"MRC-{datetime.now().year}-{secrets.randbelow(9000) + 1000}",
                "createdAt": datetime.now().isoformat(),
                "status": "Placed",
                "step": 1,
                "items": items,
                "subtotal": subtotal,
                "discount": total_mrp - subtotal,
                "couponDiscount": coupon_disc,
                "couponCode": st["appliedCoupon"]["code"] if st.get("appliedCoupon") else None,
                "deliveryFee": delivery_fee,
                "total": max(0, subtotal - coupon_disc + delivery_fee),
                "paymentMethod": body.get("paymentMethod", "UPI"),
                "address": body.get("address", {}),
            }
            st["orders"].insert(0, order)
            st["cart"] = []
            st["appliedCoupon"] = None
            save_state(st)
            return self.send_json(201, {"order": order})

        if path.startswith("/api/orders/") and path.endswith("/cancel"):
            oid = path.split("/")[-2]
            ord_obj = next((o for o in st["orders"] if o["id"] == oid), None)
            if ord_obj:
                ord_obj["status"] = "Cancelled"
                ord_obj["step"] = 0
                save_state(st)
            return self.send_json(200, {"order": ord_obj})

        if path == "/api/auth/register":
            email = str(body.get("email", "")).strip().lower()
            name = str(body.get("name", "")).strip()
            pw = str(body.get("password", ""))
            if not email or len(pw) < 6:
                return self.send_json(400, {"error": "Provide a valid email and password (min 6 chars)."})
            if any(u["email"] == email for u in st["users"]):
                return self.send_json(409, {"error": "Account already exists."})
            user = {"id": f"usr-{int(datetime.now().timestamp())}", "name": name, "email": email, "memberSince": datetime.now().strftime("%b %Y"), "tier": "MERCY Insider"}
            st["users"].append({**user, "passwordHash": hash_password(pw)})
            st["user"] = user
            save_state(st)
            return self.send_json(201, {"user": user})

        if path == "/api/auth/login":
            email = str(body.get("email", "")).strip().lower()
            pw = str(body.get("password", ""))
            found = next((u for u in st["users"] if u["email"] == email and verify_password(pw, u["passwordHash"])), None)
            if not found:
                return self.send_json(401, {"error": "Invalid email or password."})
            safe = {k: v for k, v in found.items() if k != "passwordHash"}
            st["user"] = safe
            save_state(st)
            return self.send_json(200, {"user": safe})

        if path == "/api/auth/logout":
            st["user"] = None
            save_state(st)
            return self.send_json(200, {"ok": True})

        if path == "/api/newsletter":
            email = str(body.get("email", "")).strip().lower()
            if email and email not in st["newsletter"]:
                st["newsletter"].append(email)
                save_state(st)
            return self.send_json(200, {"ok": True})

        return self.send_json(404, {"error": "Unknown API endpoint"})

    def do_PATCH(self):
        if self.path == "/api/cart":
            body = self.read_json()
            st = load_state()
            idx = int(body.get("index", -1))
            if 0 <= idx < len(st["cart"]):
                if "qty" in body:
                    q = int(body["qty"])
                    if q <= 0:
                        st["cart"].pop(idx)
                    else:
                        st["cart"][idx]["qty"] = min(10, q)
                if "size" in body and 0 <= idx < len(st["cart"]):
                    st["cart"][idx]["size"] = body["size"]
                save_state(st)
            return self.send_json(200, {"cart": st["cart"]})
        return self.send_json(404, {"error": "Not found"})

    def do_DELETE(self):
        if self.path == "/api/coupons":
            st = load_state()
            st["appliedCoupon"] = None
            save_state(st)
            return self.send_json(200, {"coupon": None})
        if self.path.startswith("/api/cart/"):
            idx = int(self.path.split("/")[-1])
            st = load_state()
            if 0 <= idx < len(st["cart"]):
                st["cart"].pop(idx)
            if not st["cart"]:
                st["appliedCoupon"] = None
            save_state(st)
            return self.send_json(200, {"cart": st["cart"], "appliedCoupon": st["appliedCoupon"]})
        return self.send_json(404, {"error": "Not found"})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("127.0.0.1", port), MercyHandler)
    print(f"MERCY server running at http://localhost:{port}")
    server.serve_forever()
