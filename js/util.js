// Shared helpers. Pure functions are kept free of DOM access so they can be unit-tested in Node.

export const STATUS = {
  placed: "অর্ডার নেওয়া হয়েছে",
  at_market: "বাজারে",
  out_for_delivery: "ডেলিভারির পথে",
  delivered: "পৌঁছে গেছে",
  cancelled: "ক্যান্সেল"
};
export const STATUS_FLOW = ["placed", "at_market", "out_for_delivery", "delivered"];
export const QTY_OPTIONS = [250, 500, 1000, 1500, 2000, 5000, 10000];
export const SLOTS = ["7:00 – 8:00 AM", "8:00 – 9:00 AM", "9:00 – 10:00 AM", "10:00 – 11:00 AM"];
export const CANCEL_REASONS = ["mistake", "mind", "wrong", "other"];
export const CANCEL_REASON_EN = { mistake: "Ordered by mistake", mind: "Changed my mind", wrong: "Wrong date or slot", other: "Other" };
export const MAX_PHOTOS = 3;
export const MIN_OPTIONS = [250, 500, 1000];
// Quantity choices shown to the customer: 4 options starting at the item's minimum.
export function qtyOptions(f) {
  const min = MIN_OPTIONS.includes(Number(f?.minGrams)) ? Number(f.minGrams) : 250;
  const step = min === 1000 ? 500 : 250;
  const first = [min, min + step, min + 2 * step];
  return min === 500 ? [500, 750, 1000, 1500] : [...first, min + 3 * step];
}
export const BOOKING_DAYS = 90;
export const CATEGORIES = { fish: "মাছ", chicken: "মুরগি", meat: "মাটন", veg: "সবজি" };
export const CAT_ORDER = ["fish", "chicken", "meat", "veg"]; // "meat" is shown as Mutton
export const PAY_METHOD = {
  cod: "ডেলিভারির সময় ক্যাশ",
  upi_delivery: "ডেলিভারির পর UPI",
  upi_now: "আগে UPI"
};

export const DEFAULT_SETTINGS = {
  deliveryCharge: 30,
  prepaidThreshold: 400,
  upiId: "",
  whatsapp: "",
  bookingOpen: true,
  closedDates: [],
  // Delivery area: a circle around the centre point (approx. Barasat police station; admin can change it in Settings).
  deliveryRadiusKm: 7,
  centerLat: 22.7226,
  centerLng: 88.4812
};

// Straight-line distance in km between two lat/lng points (haversine).
export function distKm(lat1, lng1, lat2, lng2) {
  const r = (x) => (x * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
// null when the point is unknown; true/false otherwise.
export function inDeliveryArea(lat, lng, s) {
  if (lat == null || lng == null) return null;
  const r = Number(s.deliveryRadiusKm);
  if (!(r > 0)) return true; // radius 0 / empty = no limit
  return distKm(lat, lng, Number(s.centerLat), Number(s.centerLng)) <= r;
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

// Lower-case, Unicode-normalise and drop zero-width characters so typing variants still match.
export function norm(s) {
  return String(s ?? "").normalize("NFC").replace(/[​-‍⁠﻿]/g, "").toLowerCase().trim();
}

export function cleanPhone(p) {
  let d = String(p || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}
export const validPhone = (p) => /^[6-9]\d{9}$/.test(cleanPhone(p));
export const phoneToEmail = (p) => cleanPhone(p) + "@taajify.app";
export const emailToPhone = (e) => String(e || "").split("@")[0];
// Admin and delivery logins accept either a phone number or a real email.
export function loginToEmail(v) {
  v = String(v || "").trim();
  return v.includes("@") ? v.toLowerCase() : phoneToEmail(v);
}

export const rs = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");

export function gramsLabel(g) {
  if (g >= 1000) {
    const kg = g / 1000;
    const t = Number.isInteger(kg) ? String(kg) : kg.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    return t + " কেজি";
  }
  return g + " গ্রাম";
}
export const lineAmount = (pricePerKg, grams) => Math.round((pricePerKg * grams) / 1000);

// ---- India time (all dates in the app are IST calendar dates, "YYYY-MM-DD") ----
const IST_MS = 5.5 * 3600 * 1000;
export function istDate(offsetDays = 0, now = Date.now()) {
  return new Date(now + IST_MS + offsetDays * 864e5).toISOString().slice(0, 10);
}
export function addDays(ds, n) {
  const [y, m, d] = ds.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
// Customers can book for a delivery date until 04:00 IST on that date, so before 04:00 "today" is still bookable.
export const firstBookingDate = (now = Date.now()) => (istHour(now) < 4 ? istDate(0, now) : istDate(1, now));
export function fmtTime(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
export const fishImages = (f) => (Array.isArray(f.images) && f.images.length ? f.images : f.image ? [f.image] : []);
// Small copies of the photos (used on cards/lists); the big photos live in fishFull/{id} and load only on the product page.
export const fishThumbs = (f) => (Array.isArray(f.thumbs) && f.thumbs.length ? f.thumbs : fishImages(f));
export function makeThumb(dataUrl, side = 420, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("thumb failed"));
    img.src = dataUrl;
  });
}
export const istHour = (now = Date.now()) => new Date(now + IST_MS).getUTCHours();

// Customers can cancel until 04:00 IST on the delivery date (04:00 IST == 22:30 UTC the day before).
export function cancelDeadlineMs(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d) - 90 * 60 * 1000;
}
export const canCancel = (order, now = Date.now()) =>
  order.status === "placed" && now < cancelDeadlineMs(order.deliveryDate);

const DAYS = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function dateLabel(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${DAYS[dt.getUTCDay()]}, ${d} ${MONTHS[m - 1]}`;
}

// ---- Maps ----
export function mapsView(a) {
  if (a && a.lat != null && a.lng != null) return `https://www.google.com/maps/search/?api=1&query=${a.lat},${a.lng}`;
  const q = [a?.room, a?.area, a?.landmark].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
export function mapsRoute(a) {
  if (a && a.lat != null && a.lng != null) return `https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}`;
  return mapsView(a);
}

// ---- Orders ----
export function orderTotals(lines, deliveryCharge) {
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const delivery = lines.length ? deliveryCharge : 0;
  return { subtotal, delivery, total: subtotal + delivery };
}
// Cash the delivery partner has to collect (0 when the customer already paid online).
// Payment state shown to the delivery partner: paid | verify (admin still checking UPI) | collect (take cash).
export function payState(o) {
  const p = o.payment || {};
  if (p.status === "paid") return "paid";
  if (p.method === "upi_now" && p.status === "submitted") return "verify";
  return "collect";
}
export function collectAmount(o) {
  const p = o.payment || {};
  if (p.status === "paid") return 0;
  return p.method === "cod" || p.method === "upi_delivery" || p.status === "not_received" ? o.total : 0;
}
export function aggregateFish(orders) {
  const map = new Map();
  for (const o of orders) {
    if (o.status === "cancelled") continue;
    for (const it of o.items || []) {
      const cur = map.get(it.fishId) || { fishId: it.fishId, nameBn: it.nameBn, nameEn: it.nameEn, grams: 0, orders: 0 };
      cur.grams += it.grams;
      cur.orders += 1;
      map.set(it.fishId, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.grams - a.grams);
}
export const shortId = (id) => String(id || "").slice(-6).toUpperCase();
export const fishTitle = (f) => (f.nameEn ? `${f.nameBn} (${f.nameEn})` : f.nameBn);
export function matchesFish(f, q) {
  const nq = norm(q);
  if (!nq) return true;
  return [f.nameBn, f.nameEn, ...(f.aliases || [])].some((x) => norm(x).includes(nq));
}

// ---- Browser-only helpers ----
export function toast(msg, ms = 2600) {
  let el = document.getElementById("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); }
  el.textContent = msg;
  el.className = "show";
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = ""; }, ms);
}

// Shrinks an image file and returns a JPEG data URL small enough to store inside a Firestore document.
export function resizeImage(file, maxSide = 480, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image load failed")); };
    img.src = url;
  });
}

export function registerSW() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}

export function authErrorText(e) {
  const c = e && e.code ? e.code : "";
  if (c === "auth/invalid-credential" || c === "auth/wrong-password" || c === "auth/user-not-found" || c === "auth/invalid-login-credentials")
    return "ফোন নম্বর বা পাসওয়ার্ড ভুল";
  if (c === "auth/email-already-in-use") return "এই নম্বরে আগেই অ্যাকাউন্ট আছে, লগ ইন করুন";
  if (c === "auth/weak-password") return "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন";
  if (c === "auth/invalid-email") return "ফোন নম্বর ঠিক নয়";
  if (c === "auth/too-many-requests") return "অনেকবার চেষ্টা হয়েছে, একটু পরে আবার চেষ্টা করুন";
  if (c === "auth/network-request-failed") return "ইন্টারনেট নেই";
  if (c === "auth/operation-not-allowed") return "Firebase-এ Email/Password লগ ইন চালু করা নেই";
  return "কিছু একটা সমস্যা হয়েছে (" + (c || (e && e.message) || "unknown") + ")";
}
