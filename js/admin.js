// Admin panel: orders by date with live totals, fish + prices, delivery partners, settings, refunds.
import {
  db, auth, signOut, createSecondaryAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, writeBatch, serverTimestamp
} from "./fb.js";
import * as U from "./util.js";
import { startGate } from "./gate.js";
import { authErrorText } from "./i18n.js";

const { esc, rs, toast } = U;

// Admin is English only, so these do not use the customer language setting.
const STATUS = { placed: "Order placed", at_market: "At the market", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };
const PAY_METHOD = { cod: "Cash on delivery", upi_delivery: "UPI on delivery", upi_now: "UPI in advance" };
const CATEGORIES = { fish: "Fish", chicken: "Chicken", meat: "Mutton", veg: "Vegetables" };
const CANCEL_REASON_EN = U.CANCEL_REASON_EN;
const stars = (n) => `<span style="color:#f0a500">${"★".repeat(n)}${"☆".repeat(5 - n)}</span>`;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dateLabel(ds) {
  const [y, m, d] = ds.split("-").map(Number);
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${d} ${MONTHS[m - 1]}`;
}
function gramsLabel(g) {
  if (g < 1000) return g + " g";
  return String(+(g / 1000).toFixed(2)) + " kg";
}
const root = document.getElementById("app");

startGate({ root, role: "admin", title: "Admin login", onReady: initAdmin });

const DEFAULT_FISH = [
  { nameBn: "রুই", nameEn: "Rui", pricePerKg: 180, sizeNote: "~1.2 kg+", available: true },
  { nameBn: "কাতলা", nameEn: "Katla", pricePerKg: 250, sizeNote: "~1.7 kg+", available: true },
  { nameBn: "ইলিশ", nameEn: "Hilsa", pricePerKg: 800, sizeNote: "~700 g+", available: true },
  // Prices not known yet: hidden from customers until the admin sets a price and ticks "available".
  { nameBn: "মাগুর", nameEn: "Magur", pricePerKg: 0, sizeNote: "", available: false },
  { nameBn: "বাটা", nameEn: "Bata", pricePerKg: 0, sizeNote: "", available: false }
];

const createdMs = (o) => o.createdAt?.toMillis?.() ?? 0;
const timeLabel = (ms) => ms ? new Date(ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }) : "";
const defaultDate = () => U.firstBookingDate();

function initAdmin() {
  const A = {
    tab: "orders", date: defaultDate(),
    orders: [], fish: [], settings: { ...U.DEFAULT_SETTINGS }, partners: [], cancelled: [],
    dirty: false, orderUnsub: null, unsubs: [],
    pdocs: {}, future: [], futureFrom: U.addDays(U.firstBookingDate(), 1), fPick: "", futureUnsub: null, formImgs: [],
    dDate: U.istDate(0), delivered: [], delUnsub: null, todayOrders: [], mCat: "fish", interested: [], idate: "", iall: false, customers: null, cq: ""
  };

  // "New" badges: ids the admin has already seen are remembered in this browser.
  const seenMem = {};
  const getSeen = (k) => {
    if (k in seenMem) return seenMem[k];
    let v = null;
    try { v = JSON.parse(localStorage.getItem("taajify_seen_" + k) || "null"); } catch (e) { /* storage unavailable */ }
    return (seenMem[k] = v ? new Set(v) : null);
  };
  const saveSeen = (k, set) => {
    seenMem[k] = set;
    try { localStorage.setItem("taajify_seen_" + k, JSON.stringify([...set])); } catch (e) { /* storage unavailable */ }
  };
  const initSeen = (k, ids) => { if (getSeen(k) === null) saveSeen(k, new Set(ids)); };

  root.className = "app wide";
  root.innerHTML = `
    <div class="topbar"><img class="wm" src="images/wordmark.png" alt="Taajify">
      <div class="row"><span class="muted small">Admin</span><button class="btn sm ghost" id="logout">Log out</button></div></div>
    <div class="atabs" id="tabs"></div>
    <div id="content"></div>`;
  document.getElementById("logout").onclick = () => { if (confirm("Log out?")) signOut(auth); };
  const $content = document.getElementById("content");
  const $tabs = document.getElementById("tabs");
  const err = (e) => console.error(e);

  // ------------------------------------------------------------ subscriptions
  A.unsubs.push(onSnapshot(collection(db, "fish"), (s) => {
    A.fish = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.nameBn).localeCompare(String(b.nameBn)));
    softRender();
  }, err));
  A.unsubs.push(onSnapshot(doc(db, "settings", "app"), (s) => {
    A.settings = { ...U.DEFAULT_SETTINGS, ...(s.exists() ? s.data() : {}) };
    softRender();
  }, err));
  A.unsubs.push(onSnapshot(query(collection(db, "roles"), where("role", "==", "delivery")), (s) => {
    A.partners = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    softRender();
  }, err));
  A.unsubs.push(onSnapshot(collection(db, "interested"), (s) => {
    A.interested = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => createdMs(y) - createdMs(x));
    softRender();
  }, err));
  A.unsubs.push(onSnapshot(collection(db, "partnerDocs"), (s) => {
    A.pdocs = {};
    s.docs.forEach((d) => { A.pdocs[d.id] = d.data(); });
    if (A.tab === "partners") softRender();
  }, err));
  A.unsubs.push(onSnapshot(query(collection(db, "orders"), where("status", "==", "cancelled")), (s) => {
    A.cancelled = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    initSeen("cancelled", A.cancelled.map((o) => o.id));
    softRender();
  }, err));
  A.unsubs.push(onSnapshot(query(collection(db, "orders"), where("status", "==", "delivered")), (s) => {
    A.todayOrders = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    initSeen("delivered", A.todayOrders.filter((o) => o.status === "delivered").map((o) => o.id));
    softRender();
  }, err));
  function subDelivered() {
    if (A.delUnsub) A.delUnsub();
    A.delUnsub = onSnapshot(query(collection(db, "orders"), where("deliveryDate", "==", A.dDate)), (s) => {
      A.delivered = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      softRender();
    }, err);
  }
  subDelivered();
  function subOrders() {
    if (A.orderUnsub) A.orderUnsub();
    A.orderUnsub = onSnapshot(query(collection(db, "orders"), where("deliveryDate", "==", A.date)), (s) => {
      A.orders = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      softRender();
    }, err);
  }
  subOrders();
  function subFuture() {
    if (A.futureUnsub) A.futureUnsub();
    A.futureUnsub = onSnapshot(query(collection(db, "orders"), where("deliveryDate", ">=", A.futureFrom)), (s) => {
      A.future = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      softRender();
    }, err);
  }

  // ------------------------------------------------------------ rendering
  function refundList() {
    return A.cancelled.filter((o) => o.payment?.method === "upi_now" && ["submitted", "paid"].includes(o.payment?.status))
      .sort((a, b) => createdMs(b) - createdMs(a));
  }

  function render() {
    A.dirty = false;
    const rc = refundList().length;
    const cancelledIds = A.cancelled.map((o) => o.id);
    const deliveredIds = A.todayOrders.filter((o) => o.status === "delivered").map((o) => o.id);
    if (A.tab === "cancelled") saveSeen("cancelled", new Set([...(getSeen("cancelled") || []), ...cancelledIds]));
    if (A.tab === "delivered") saveSeen("delivered", new Set([...(getSeen("delivered") || []), ...deliveredIds]));
    const unseen = (k, ids) => { const s = getSeen(k); return s ? ids.filter((id) => !s.has(id)).length : 0; };
    const intIds = A.interested.map((x) => x.id);
    if (A.tab === "interested") saveSeen("interested", new Set(intIds));
    const intSeen = getSeen("interested") || new Set();
    const badge = { interested: [intIds.filter((id) => !intSeen.has(id)).length, ""], refunds: [rc, ""], cancelled: [unseen("cancelled", cancelledIds), ""], delivered: [unseen("delivered", deliveredIds), " green"] };
    const tabs = [["orders", "Current orders"], ["future", "Future orders"], ["delivered", "Delivered"], ["market", "Market list"], ["fish", "Items & prices"], ["partners", "Delivery partners"], ["refunds", "Refunds"], ["cancelled", "Cancelled"], ["categories", "Categories"], ["interested", "Interested"], ["customers", "Customers"], ["settings", "Settings"]];
    $tabs.innerHTML = tabs.map(([k, l]) => {
      const b = badge[k];
      return `<button class="${A.tab === k ? "on" : ""}" data-act="tab" data-v="${k}">${l}${b && b[0] ? `<span class="cnt${b[1]}">${b[0]}</span>` : ""}</button>`;
    }).join("");
    $content.innerHTML = { orders: ordersTab, future: futureTab, delivered: deliveredTab, market: marketTab, fish: fishTab, partners: partnersTab, refunds: refundsTab, cancelled: cancelledTab, categories: categoriesTab, interested: interestedTab, customers: customersTab, settings: settingsTab }[A.tab]();
  }
  // Data snapshots must never swap the DOM while the user is typing or in the middle of a tap.
  let pointerDown = false;
  function softRender() {
    const a = document.activeElement;
    const typing = a && $content.contains(a) && ["INPUT", "SELECT", "TEXTAREA"].includes(a.tagName);
    if (typing || pointerDown) { A.dirty = true; return; }
    render();
  }
  const flush = (ms) => { if (A.dirty) setTimeout(() => { if (A.dirty) softRender(); }, ms); };
  const onPointerDown = () => { pointerDown = true; };
  const onPointerUp = () => { pointerDown = false; flush(150); };
  const onFocusOut = () => flush(600);
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("pointerup", onPointerUp, true);
  document.addEventListener("pointercancel", onPointerUp, true);
  document.addEventListener("focusout", onFocusOut);

  // ------------------------------------------------------------ orders tab
  const proofImg = (o) => (o.payment?.proof ? `<img class="proofimg" src="${esc(o.payment.proof)}" alt="Payment screenshot" data-act="proof" data-id="${o.id}">` : "");
  function payLine(o) {
    const p = o.payment || {};
    const m = PAY_METHOD[p.method] || p.method || "";
    if (o.status === "cancelled") {
      if (p.status === "not_received") return `${m} · <span class="badge cancelled">Payment not received</span>`;
      if (p.method !== "upi_now") return m;
      return `${m} · ` + (p.status === "refunded" ? '<span class="badge delivered">Refunded</span>' : p.status === "void" ? '<span class="badge">No refund needed</span>'
        : `<span class="badge warn">Refund due</span> UTR: <b>${p.utr ? esc(p.utr) : "not given"}</b>${proofImg(o)}`);
    }
    if (p.status === "paid" || o.codCollected) return "";
    const cash = o.codCollected ? '<span class="badge delivered">Cash collected by delivery partner</span>' : '<span class="badge warn">Cash pending</span>';
    if (p.status === "not_received") return `${m} · <span class="badge cancelled">Payment not received</span> ${cash}${p.method === "upi_now" ? ` UTR: <b>${p.utr ? esc(p.utr) : "not given"}</b>${proofImg(o)}` : ""}`;
    if (p.method === "upi_now") return `${m} · <span class="badge warn">To verify</span> UTR: <b>${p.utr ? esc(p.utr) : "not given"}</b> <span class="muted small">(customer says paid)</span>${proofImg(o)}`;
    return `${m} · ${cash}`;
  }

  const isCash = (o) => { const p = o.payment || {}; return !!o.codCollected || (p.status !== "paid" && (p.method === "cod" || p.method === "upi_delivery" || p.status === "not_received")); };
  // Two tags under the total: the way the customer pays is outlined, and turns green once the money is really in.
  function payTags(o) {
    const p = o.payment || {};
    // Only after delivery: the way the money really came in turns green, the other stays grey. Both always sit in a light outline.
    const delivered = o.status === "delivered";
    const cashDone = delivered && (!!o.codCollected || (p.status === "paid" && p.method !== "upi_now"));
    const upiDone = delivered && !cashDone && p.status === "paid" && p.method === "upi_now";
    const tag = (label, done) => `<span class="ptag ${done ? "done" : ""}">${label}</span>`;
    return `<div class="ptags">${tag("UPI in advance", upiDone)}${tag("Cash on delivery", cashDone)}</div>`;
  }
  function cashBlock(o) {
    if (o.status !== "delivered" || !isCash(o)) return "";
    const v = o.partnerCash || "pending";
    return `<div class="${v === "yes" ? "banner ok" : "banner err"} mt-s"><b>${v === "yes" ? "Cash received from delivery partner" : "Cash to be collected from delivery partner " + rs(o.total)}</b></div>
      <div class="ctl"><span class="lbl">Cash received from delivery partner?</span>
        <select data-act="pcash" data-id="${o.id}">${[["pending", "Pending"], ["yes", "Yes"], ["no", "No"]].map(([k, l]) => `<option value="${k}" ${v === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>`;
  }
  function deliveredInfo(o) {
    const p = o.payment || {};
    const pay = p.status === "paid" || o.codCollected ? "Paid" : p.status === "not_received" ? "Not received" : p.method === "upi_now" ? "To verify" : "Pending";
    return `<div class="small mt-s"><b>Delivered by ${esc(o.deliveryPartnerName || "admin")}</b> · Payment: <b>${pay}</b></div>`;
  }
  function orderCard(o) {
    const cancelled = o.status === "cancelled";
    const a = o.address || {};
    const phone = U.cleanPhone(o.phone);
    const partners = A.partners.filter((p) => p.active !== false);
    const hasCurrent = !o.deliveryPartnerUid || partners.some((p) => p.id === o.deliveryPartnerUid);
    const ps = o.payment?.status;
    const pstat = ps === "paid" ? "paid" : ps === "not_received" ? "not_received" : "open";
    const upi = o.payment?.method === "upi_now";
    return `<div class="ocard ${cancelled ? "cancelled" : o.status === "delivered" ? "delivered" : ""}">
      <div class="hd"><div><b>#${U.shortId(o.id)}</b> · <b>${esc(o.customerName)}</b>
        </div>
        <span class="badge ${cancelled ? "cancelled" : o.status === "delivered" ? "delivered" : ""}">${STATUS[o.status] || o.status}</span></div>
      <div class="small mt-s"><b>📅 For ${dateLabel(o.deliveryDate)}</b> · ${esc(o.deliverySlot)} <span class="muted">· ordered ${timeLabel(createdMs(o))}</span></div>
      ${cancelled && o.cancelledAt ? `<div class="small muted">Cancelled ${timeLabel(o.cancelledAt.toMillis?.() ?? 0)}</div>` : ""}
      ${o.remarks ? `<div class="small mt-s"><b>📝 Customer remarks:</b> ${esc(o.remarks)}</div>` : ""}
      ${cancelled && o.cancelReason ? `<div class="small mt-s" style="color:var(--danger)">Reason - ${esc(CANCEL_REASON_EN[o.cancelReason] || o.cancelReason)}${o.cancelNote ? ": " + esc(o.cancelNote) : ""}</div>` : ""}
      <div class="row wrap mt-s small">
        <a href="tel:${phone}">📞 ${esc(o.phone)}</a>
        <a target="_blank" rel="noopener" href="https://wa.me/91${phone}">WhatsApp</a>
        <a target="_blank" rel="noopener" href="${esc(U.mapsView(a))}">📍 Map</a>
      </div>
      <div class="small mt-s"><span class="pill">${esc(a.type || "")}</span> ${esc(a.room || "")}, ${esc(a.area || "")}${a.landmark ? " (" + esc(a.landmark) + ")" : ""}</div>
      <div class="mt-s">${(o.items || []).map((i) =>
        `<div class="line"><span>${esc(U.fishTitle(i))} <span class="muted">· ${gramsLabel(i.grams)} × ${rs(i.pricePerKg)}</span></span><span>${rs(i.amount)}</span></div>`).join("")}
        <div class="line"><span class="muted">Delivery</span><span>${rs(o.deliveryCharge)}</span></div>
        <div class="line tot"><span>Total</span><span>${rs(o.total)}</span></div>
        ${cancelled ? "" : payTags(o)}</div>
      <div class="small mt-s">${payLine(o)}</div>
      ${o.rating ? `<div class="small mt-s">Taajify: ${stars(o.rating)}${o.ratingRemark ? " – " + esc(o.ratingRemark) : ""}</div>` : ""}
      ${o.status === "delivered" ? deliveredInfo(o) + cashBlock(o) : ""}
      ${cancelled || o.status === "delivered" ? "" : `<div class="ctl">
        <select data-act="status" data-id="${o.id}">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <select data-act="assign" data-id="${o.id}">
          <option value="">Delivery partner: none</option>
          ${partners.map((p) => `<option value="${p.id}" ${o.deliveryPartnerUid === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
          ${hasCurrent ? "" : `<option value="${o.deliveryPartnerUid}" selected>${esc(o.deliveryPartnerName || "Disabled partner")}</option>`}
        </select>
        <span class="lbl">Payment status</span>
        <select data-act="paystat" data-id="${o.id}">
          <option value="open" ${pstat === "open" ? "selected" : ""}>${upi ? "To verify" : "Pending"}</option>
          <option value="paid" ${pstat === "paid" ? "selected" : ""}>Paid</option>
          ${upi ? `<option value="not_received" ${pstat === "not_received" ? "selected" : ""}>Not received</option>` : ""}
        </select>
      </div>`}
    </div>`;
  }

  function ordersTab() {
    const d = A.date;
    const list = [...A.orders].sort((a, b) => createdMs(a) - createdMs(b));
    const active = list.filter((o) => o.status !== "cancelled");
    const closed = (A.settings.closedDates || []).includes(d);
    const revenue = active.reduce((s, o) => s + o.total, 0);
    const pendingUpi = active.filter((o) => o.payment?.method === "upi_now" && o.payment?.status === "submitted").length;
    return `
      <div class="box row wrap">
        <button class="btn sm ghost" data-act="shift" data-n="-1">◀</button>
        <input type="date" id="date" value="${d}" style="width:auto">
        <button class="btn sm ghost" data-act="shift" data-n="1">▶</button>
        <button class="btn sm light" data-act="today" data-n="0">Today</button>
        <button class="btn sm light" data-act="today" data-n="1">Tomorrow</button>
        <button class="btn sm ghost" data-act="csv">⬇ Download CSV</button>
        <span class="grow"></span>
        <b>${dateLabel(d)}</b>
      </div>
      ${closed ? `<div class="banner err row between"><span>Booking is closed for this date.</span><button class="btn sm" data-act="toggle-date">Reopen</button></div>`
               : `<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn sm ghost" data-act="toggle-date">Close booking for this date</button></div>`}
      <div class="muted small mt-s">${active.length} orders · ${rs(revenue)}</div>
      ${pendingUpi ? `<div class="banner mt-s">${pendingUpi} order(s) with UPI payment still to verify.</div>` : ""}
      ${active.filter((o) => o.status !== "delivered").map(orderCard).join("")}`;
  }

  // ------------------------------------------------------------ delivered tab
  function deliveredTab() {
    const ms = (o) => o.deliveredAt?.toMillis?.() ?? createdMs(o);
    const list = A.delivered.filter((o) => o.status === "delivered").sort((x, y) => ms(y) - ms(x));
    const kg = list.reduce((s, o) => s + (o.items || []).reduce((n, i) => n + i.grams, 0), 0);
    return `<div class="box row wrap">
        <button class="btn sm ghost" data-act="dshift" data-n="-1">◀</button>
        <input type="date" id="ddate" value="${A.dDate}" style="width:auto">
        <button class="btn sm ghost" data-act="dshift" data-n="1">▶</button>
        <button class="btn sm light" data-act="dtoday">Today</button>
        <button class="btn sm ghost" data-act="csv-del">⬇ Download CSV</button>
        <span class="grow"></span><b>${dateLabel(A.dDate)}</b></div>
      <div class="muted small mt-s">${list.length} delivered · ${gramsLabel(kg)} · ${rs(list.reduce((s, o) => s + o.total, 0))}</div>
      ${list.length ? list.map(orderCard).join("") : '<div class="box center">No delivered orders for this date</div>'}`;
  }

  // ------------------------------------------------------------ market list tab (total quantity per item, by category)
  function marketTab() {
    const agg = U.aggregateFish(A.orders);
    const catOf = (r) => (A.fish.find((f) => f.id === r.fishId)?.category) || "fish";
    const rows = agg.filter((r) => catOf(r) === A.mCat);
    const total = rows.reduce((s, r) => s + r.grams, 0);
    const placedN = A.orders.filter((o) => o.status === "placed").length;
    return `<div class="box row wrap">
        <button class="btn sm ghost" data-act="shift" data-n="-1">◀</button>
        <input type="date" id="date" value="${A.date}" style="width:auto">
        <button class="btn sm ghost" data-act="shift" data-n="1">▶</button>
        <button class="btn sm light" data-act="today" data-n="0">Today</button>
        <button class="btn sm light" data-act="today" data-n="1">Tomorrow</button>
        <span class="grow"></span><b>${dateLabel(A.date)}</b></div>
      <div class="chips mt-s">${Object.entries(CATEGORIES).map(([k, l]) =>
        `<button class="chip ${A.mCat === k ? "on" : ""}" data-act="mcat" data-v="${k}">${l}</button>`).join("")}</div>
      <div class="box">
        ${rows.length ? `<table class="t"><tr><th>Item</th><th class="num">Total</th></tr>
          ${rows.map((r) => `<tr><td><b>${esc(r.nameBn)}</b> <span class="muted">${esc(r.nameEn || "")}</span></td><td class="num"><b>${gramsLabel(r.grams)}</b></td></tr>`).join("")}
          <tr><td><b>All ${CATEGORIES[A.mCat]}</b></td><td class="num"><b>${gramsLabel(total)}</b></td></tr></table>`
          : `<div class="muted">No ${CATEGORIES[A.mCat].toLowerCase()} ordered for this date.</div>`}
      </div>
      <div class="row wrap">
        ${rows.length || placedN ? `<button class="btn sm ghost" data-act="copy-list">Copy list</button>` : ""}
        ${placedN ? `<button class="btn sm" data-act="bulk-market">${placedN} orders → "At the market"</button>` : ""}
      </div>
      <div class="muted small mt-s">Cancelled orders are not counted.</div>`;
  }

  // ------------------------------------------------------------ future bookings tab
  function futureTab() {
    const all = A.future.filter((o) => o.status !== "cancelled");
    const list = (A.fPick ? all.filter((o) => o.deliveryDate === A.fPick) : all)
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate) || createdMs(a) - createdMs(b));
    const byDate = new Map();
    list.forEach((o) => { if (!byDate.has(o.deliveryDate)) byDate.set(o.deliveryDate, []); byDate.get(o.deliveryDate).push(o); });
    return `<div class="box row wrap">
        <b>Pick a date</b><input type="date" id="fdate" value="${A.fPick}" min="${A.futureFrom}" style="width:auto">
        ${A.fPick ? `<button class="btn sm light" data-act="future-reset">Show all dates</button>` : ""}
        <span class="grow"></span><span class="muted small">${list.length} active orders</span></div>
      ${byDate.size ? [...byDate.entries()].map(([d, os]) => {
        const kg = os.reduce((s, o) => s + (o.items || []).reduce((a, i) => a + i.grams, 0), 0);
        return `<h3 style="margin:16px 0 0">📅 ${dateLabel(d)} <span class="muted small">· ${os.length} orders · ${gramsLabel(kg)} · ${rs(os.reduce((s, o) => s + o.total, 0))}</span></h3>${os.map(orderCard).join("")}`;
      }).join("") : `<div class="box center">${A.fPick ? "No bookings for this date." : "No future bookings yet."}</div>`}`;
  }

  // ------------------------------------------------------------ fish tab
  function fishTab() {
    if (!A.fish.length) {
      return `<div class="box center" style="padding:30px 10px">No products yet.
        <div class="row mt" style="justify-content:center">
          <button class="btn" data-act="fish-seed">Add Rui, Katla, Hilsa, Magur, Bata</button>
          <button class="btn ghost" data-act="fish-new">Add new</button></div>
        <div class="muted small mt-s">(Set a price for Magur and Bata and tick "Available". Add the other fish and all photos yourself.)</div></div>`;
    }
    const oldN = A.fish.filter((f) => U.fishImages(f).length && !(f.thumbs && f.thumbs.length)).length;
    return `${oldN ? `<div class="box"><b>${oldN} product(s) have heavy photos.</b> <span class="muted small">This makes the shop open much faster. Photo quality on the product page stays the same.</span>
      <div class="mt-s"><button class="btn sm" data-act="fish-optimize">Optimize photos</button></div></div>` : ""}
      <div class="row between"><h3 style="margin:10px 0">Items & prices</h3><button class="btn sm" data-act="fish-new">+ New</button></div>
      <div class="box">${A.fish.map((f) => `
        <div class="fishrow">
          ${U.fishThumbs(f)[0] ? `<img class="thumb" src="${esc(U.fishThumbs(f)[0])}" alt="">` : '<div class="thumb"></div>'}
          <div class="grow"><b>${esc(f.nameBn)}</b> <span class="muted">${esc(f.nameEn || "")}</span>
            <div class="muted small">${esc(CATEGORIES[f.category || "fish"] || "")} · ${U.fishThumbs(f).length} photo(s)${f.sizeNote ? " · " + esc(f.sizeNote) : ""}</div></div>
          <div class="row"><span>₹</span><input class="price" type="number" inputmode="decimal" min="1" step="1" value="${f.pricePerKg}" data-act="price" data-id="${f.id}"><span class="muted small">/kg</span></div>
          <label class="row small"><input type="checkbox" data-act="avail" data-id="${f.id}" ${f.available === false ? "" : "checked"}> Available</label>
          <button class="btn sm ghost" data-act="fish-edit" data-id="${f.id}">Edit</button>
          <button class="btn sm danger" data-act="fish-del" data-id="${f.id}">Delete</button>
        </div>`).join("")}</div>
      <div class="muted small mt-s">A price change shows on all customers' phones immediately. Orders already placed keep their old price.</div>`;
  }

  async function openFishForm(id) {
    const f = id ? A.fish.find((x) => x.id === id) : null;
    let full = null;
    if (f && f.thumbs && f.thumbs.length) {
      try { const d = await getDoc(doc(db, "fishFull", f.id)); if (d.exists()) full = d.data().images; } catch (e) { console.error(e); }
      if (!full) return toast("Could not load the photos, try again");
    }
    A.formImgs = [...(full || U.fishImages(f || {}))].slice(0, U.MAX_PHOTOS);
    while (A.formImgs.length < U.MAX_PHOTOS) A.formImgs.push("");
    const ov = document.createElement("div");
    ov.className = "overlay";
    ov.id = "fishform";
    ov.innerHTML = `<div class="sheet">
      <h3 style="margin:0 0 6px">${f ? "Edit product" : "New product"}</h3>
      <label class="f">Bengali name *</label><input id="f-bn" type="text" value="${esc(f?.nameBn || "")}">
      <label class="f">English name</label><input id="f-en" type="text" value="${esc(f?.nameEn || "")}">
      <div class="row"><div class="grow"><label class="f">Price (₹ / kg) *</label><input id="f-price" type="number" inputmode="decimal" min="1" value="${f?.pricePerKg ?? ""}"></div>
        <div class="grow"><label class="f">Category</label><select id="f-cat">${Object.entries(CATEGORIES).map(([k, l]) =>
          `<option value="${k}" ${(f?.category || "fish") === k ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
      <label class="f">Minimum order (customers can buy from this quantity)</label>
      <select id="f-min">${U.MIN_OPTIONS.map((g) => `<option value="${g}" ${(f?.minGrams || 250) === g ? "selected" : ""}>${gramsLabel(g)}</option>`).join("")}</select>
      <label class="f">Size note (optional, e.g. ~1.2 kg+)</label><input id="f-note" type="text" value="${esc(f?.sizeNote || "")}">
      <label class="f">Other search names (optional, comma separated)</label><input id="f-alias" type="text" value="${esc((f?.aliases || []).join(", "))}">
      <label class="f">Display order (smaller first)</label><input id="f-order" type="number" value="${f?.order ?? (A.fish.length + 1)}">
      <label class="f">Photos (up to 3, the first one is the main photo)</label>
      <div>${[0, 1, 2].map((n) => `<div class="photoslot">
        <img id="pv-${n}" class="thumb ${A.formImgs[n] ? "" : "hidden"}" style="width:90px;height:90px" src="${esc(A.formImgs[n] || "")}" alt="">
        <div><input id="pf-${n}" type="file" accept="image/*" style="width:96px;font-size:11px">
        <button type="button" class="btn sm ghost" data-act="photo-clear" data-n="${n}">Remove</button></div></div>`).join("")}</div>
      <div class="row mt"><button class="btn ghost" data-act="fish-cancel">Cancel</button><button class="btn green grow" data-act="fish-save" data-id="${f ? f.id : ""}">Save</button></div>
    </div>`;
    document.body.appendChild(ov);
    [0, 1, 2].forEach((n) => ov.querySelector("#pf-" + n).addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const url = await cropPhoto(file);
        e.target.value = "";
        if (!url) return;
        A.formImgs[n] = url;
        const p = ov.querySelector("#pv-" + n);
        p.src = url; p.classList.remove("hidden");
      } catch (x) { console.error(x); toast("Could not read the image"); }
    }));
  }

  // Square crop: drag the photo to move it, slider to zoom. Returns a 720x720 JPEG data URL (or null if cancelled).
  function cropPhoto(file, opt = {}) {
    return new Promise((resolve, reject) => {
      const src = URL.createObjectURL(file);
      const im = new Image();
      im.onerror = () => { URL.revokeObjectURL(src); reject(new Error("load")); };
      im.onload = () => {
        const ov = document.createElement("div");
        ov.className = "overlay"; ov.style.zIndex = 400;
        ov.innerHTML = `<div class="sheet"><h3 style="margin:0">Adjust photo</h3>
          <div class="muted small">Drag to move, slider to zoom. ${opt.round ? "This circle" : "This square"} is what customers see.</div>
          <div class="cropbox${opt.round ? " round" : ""}" id="cb"><img id="cbi" src="${src}" alt="" draggable="false"></div>
          <input type="range" id="cbz" min="100" max="300" value="100" style="width:100%">
          <div class="row mt"><button class="btn ghost" id="cb-cancel">Cancel</button><button class="btn green grow" id="cb-ok">Use photo</button></div></div>`;
        document.body.appendChild(ov);
        const box = ov.querySelector("#cb"), img = ov.querySelector("#cbi"), z = ov.querySelector("#cbz");
        const B = box.clientWidth;
        const base = Math.max(B / im.naturalWidth, B / im.naturalHeight);
        let zoom = 1, x = (B - im.naturalWidth * base) / 2, y = (B - im.naturalHeight * base) / 2;
        const clamp = () => {
          const w = im.naturalWidth * base * zoom, h = im.naturalHeight * base * zoom;
          x = Math.min(0, Math.max(B - w, x)); y = Math.min(0, Math.max(B - h, y));
        };
        const draw = () => { clamp(); img.style.width = im.naturalWidth * base * zoom + "px"; img.style.height = im.naturalHeight * base * zoom + "px"; img.style.transform = `translate(${x}px,${y}px)`; };
        draw();
        let drag = null;
        box.addEventListener("pointerdown", (e) => { drag = { px: e.clientX, py: e.clientY, x, y }; box.setPointerCapture(e.pointerId); });
        box.addEventListener("pointermove", (e) => { if (!drag) return; x = drag.x + e.clientX - drag.px; y = drag.y + e.clientY - drag.py; draw(); });
        ["pointerup", "pointercancel"].forEach((ev) => box.addEventListener(ev, () => { drag = null; }));
        z.addEventListener("input", () => {
          const nz = Number(z.value) / 100, cx = (B / 2 - x) / zoom, cy = (B / 2 - y) / zoom;
          zoom = nz; x = B / 2 - cx * zoom; y = B / 2 - cy * zoom; draw();
        });
        const done = (v) => { URL.revokeObjectURL(src); ov.remove(); resolve(v); };
        ov.querySelector("#cb-cancel").onclick = () => done(null);
        ov.querySelector("#cb-ok").onclick = () => {
          const OUT = opt.out || 900, k = im.naturalWidth / (im.naturalWidth * base * zoom);
          const c = document.createElement("canvas"); c.width = c.height = OUT;
          const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, OUT, OUT);
          g.drawImage(im, -x * k, -y * k, B * k, B * k, 0, 0, OUT, OUT);
          let q = 0.88, out = c.toDataURL("image/jpeg", q);
          while (out.length > (opt.maxLen || 300000) && q > 0.5) { q -= 0.08; out = c.toDataURL("image/jpeg", q); }
          done(out);
        };
      };
      im.src = src;
    });
  }

  async function optimizePhotos() {
    const list = A.fish.filter((f) => U.fishImages(f).length && !(f.thumbs && f.thumbs.length));
    let n = 0;
    for (const f of list) {
      toast(`Optimizing ${++n} / ${list.length}...`, 60000);
      try {
        const images = U.fishImages(f);
        const thumbs = await Promise.all(images.map((x) => U.makeThumb(x)));
        const b = writeBatch(db);
        b.set(doc(db, "fishFull", f.id), { images });
        b.update(doc(db, "fish", f.id), { thumbs, images: [], image: "" });
        await b.commit();
      } catch (e) { console.error(e); return toast("Stopped at " + (f.nameBn || f.id) + ". Try again."); }
    }
    toast("Done. All photos optimized.");
  }

  async function saveFish(id) {
    const g = (s) => document.querySelector("#fishform " + s);
    const nameBn = g("#f-bn").value.trim();
    const price = Number(g("#f-price").value);
    if (!nameBn) return toast("Enter the Bengali name");
    if (!(price > 0)) return toast("Enter a valid price");
    const images = A.formImgs.filter(Boolean);
    if (images.join("").length > 950000) return toast("Images are too large, use smaller ones");
    const data = {
      nameBn, nameEn: g("#f-en").value.trim(), pricePerKg: price, category: g("#f-cat").value,
      sizeNote: g("#f-note").value.trim(), minGrams: Number(g("#f-min").value) || 250,
      aliases: g("#f-alias").value.split(",").map((s) => s.trim()).filter(Boolean),
      order: Number(g("#f-order").value) || 999
    };
    if (!id) data.available = true;
    try {
      const ref = id ? doc(db, "fish", id) : doc(collection(db, "fish"));
      // Big photos go to fishFull (loaded only on the product page); small copies stay on the product for fast lists.
      data.thumbs = await Promise.all(images.map((x) => U.makeThumb(x)));
      data.images = []; data.image = "";
      const b = writeBatch(db);
      b.set(doc(db, "fishFull", ref.id), { images });
      b.set(ref, data, { merge: true });
      await b.commit();
      document.getElementById("fishform")?.remove();
      toast("Saved");
    } catch (e) { console.error(e); toast("Could not save"); }
  }

  async function seedFish() {
    const b = writeBatch(db);
    DEFAULT_FISH.forEach((f, i) => b.set(doc(collection(db, "fish")), { ...f, category: "fish", aliases: [], image: "", images: [], order: i + 1 }));
    await b.commit();
    toast("5 fish added");
  }

  // ------------------------------------------------------------ partners tab
  function partnersTab() {
    return `<div class="box"><h3>New delivery partner</h3>
        <form id="partner-form">
          <label class="f">Name</label><input id="p-name" type="text" required>
          <label class="f">Mobile number (this is the login ID)</label><input id="p-phone" type="tel" inputmode="numeric" required>
          <label class="f">Password (at least 6 characters)</label><input id="p-pw" type="text" minlength="6" required>
          <button class="btn green block mt" type="submit">Add partner</button>
        </form>
        <div class="muted small mt-s">The partner logs in on <b>delivery.html</b> with this number and password.</div></div>
      <div class="box"><h3>Partners</h3>
        ${A.partners.length ? A.partners.map((p) => `<div class="fishrow">
          <div class="grow"><b>${esc(p.name)}</b> <span class="muted">${esc(p.phone || "")}</span></div>
          <span class="badge ${p.active === false ? "cancelled" : ""}">${p.active === false ? "Disabled" : "Active"}</span>
          <button class="btn sm ghost" data-act="partner-toggle" data-id="${p.id}">${p.active === false ? "Enable" : "Disable"}</button></div>
          ${partnerDocs(p)}`).join("")
          : '<div class="muted">No partners yet</div>'}</div>`;
  }

  const DOC_TYPES = [["aadhaar", "Aadhaar card"], ["voter", "Voter card"], ["pan", "PAN card"]];
  function partnerDocs(p) {
    const d = A.pdocs[p.id] || {};
    return `<div class="pdocs">${DOC_TYPES.map(([k, label]) => `<div class="pdoc"><div class="small"><b>${label}</b></div>
      ${d[k] ? `<img src="${esc(d[k])}" alt="${label}" data-act="pdoc-view" data-id="${p.id}" data-k="${k}"><div class="row"><label class="btn sm ghost">Replace<input type="file" accept="image/*" hidden data-pdoc="${p.id}|${k}"></label><button class="btn sm ghost" data-act="pdoc-del" data-id="${p.id}" data-k="${k}">Remove</button></div>`
        : `<label class="btn sm light">Upload photo<input type="file" accept="image/*" hidden data-pdoc="${p.id}|${k}"></label>`}</div>`).join("")}</div>`;
  }
  async function savePartnerDoc(uid, k, file) {
    try {
      let url = await U.resizeImage(file, 1100, 0.7);
      if (url.length > 330000) url = await U.resizeImage(file, 900, 0.55);
      await setDoc(doc(db, "partnerDocs", uid), { [k]: url, updatedAt: serverTimestamp() }, { merge: true });
      toast("Saved");
    } catch (e) { console.error(e); toast("Could not save the photo"); }
  }

  async function addPartner() {
    const name = document.getElementById("p-name").value.trim();
    const phone = U.cleanPhone(document.getElementById("p-phone").value);
    const pw = document.getElementById("p-pw").value;
    if (!name || !U.validPhone(phone)) return toast("Enter a name and a valid number");
    if (pw.length < 6) return toast("Password must be at least 6 characters");
    const btn = document.querySelector("#partner-form button");
    btn.disabled = true;
    try {
      const a2 = createSecondaryAuth();
      let uid;
      try {
        uid = (await createUserWithEmailAndPassword(a2, U.phoneToEmail(phone), pw)).user.uid;
      } catch (e) {
        if (e.code !== "auth/email-already-in-use") throw e;
        // The number already has an account (maybe signed up as a customer): reuse it if the password matches.
        uid = (await signInWithEmailAndPassword(a2, U.phoneToEmail(phone), pw)).user.uid;
      }
      await signOut(a2);
      await setDoc(doc(db, "roles", uid), { role: "delivery", name, phone, active: true, createdAt: serverTimestamp() });
      toast("Partner added");
      document.getElementById("partner-form").reset();
    } catch (e) {
      console.error(e);
      toast(e.code === "auth/invalid-credential" ? "An account with this number already exists with a different password" : authErrorText(e, "en"));
    }
    btn.disabled = false;
  }

  // ------------------------------------------------------------ refunds tab
  function refundsTab() {
    const list = refundList();
    return `<h3 style="margin:10px 0">Refunds due</h3>
      ${list.length ? list.map((o) => `<div class="ocard">
        <div class="hd"><div><b>#${U.shortId(o.id)}</b> · <b>${esc(o.customerName)}</b></div><b>${rs(o.total)}</b></div>
        <div class="row wrap mt-s small"><a href="tel:${U.cleanPhone(o.phone)}">📞 ${esc(o.phone)}</a>
          <a target="_blank" rel="noopener" href="https://wa.me/91${U.cleanPhone(o.phone)}">WhatsApp</a>
          <span>UTR: <b>${o.payment.utr ? esc(o.payment.utr) : "not given"}</b></span>${proofImg(o)}<span class="muted">${dateLabel(o.deliveryDate)}</span></div>
        <div class="ctl"><button class="btn sm green" data-act="refunded" data-id="${o.id}">Refunded ✓</button>
          <button class="btn sm ghost" data-act="void" data-id="${o.id}">Money never arrived, no refund needed</button></div>
      </div>`).join("") : '<div class="box center">No refunds due 🎉</div>'}
      <div class="muted small mt-s">Cancelled orders that were prepaid by UPI show up here. Send the money back from your UPI app, then mark it here.</div>`;
  }

  // ------------------------------------------------------------ Interested + Customers
  const radiusKm = () => Number(A.settings.deliveryRadiusKm) || 7;
  function areaLabel(p) {
    const r = U.inDeliveryArea(p.lat, p.lng, A.settings);
    return r === null ? "Location not given" : r ? `Within ${radiusKm()} km` : `Outside ${radiusKm()} km`;
  }
  const addrText = (p) => p.area || [p.address?.room, p.address?.area].filter(Boolean).join(", ");
  function personCard(p, extra) {
    const phone = U.cleanPhone(p.phone || "");
    const lab = areaLabel(p.lat !== undefined ? p : { lat: p.address?.lat, lng: p.address?.lng });
    const col = lab.startsWith("Within") ? "#1f7a3a" : lab.startsWith("Outside") ? "#c0392b" : "#777";
    return `<div class="box"><div class="row" style="justify-content:space-between;gap:8px"><b>${esc(p.name || "(no name)")}</b><span class="small" style="font-weight:600;color:${col}">${lab}</span></div>
      <div class="small mt-s">${phone ? `<a href="tel:${phone}">${phone}</a> · <a target="_blank" rel="noopener" href="https://wa.me/91${phone}">WhatsApp</a>` : "No phone"}</div>
      <div class="small muted">${esc(addrText(p) || "No address yet")}</div>
      <div class="small muted">${extra}</div></div>`;
  }
  const dayText = (x) => (createdMs(x) ? timeLabel(createdMs(x)) : "date not recorded");
  const istDay = (ms) => new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  function interestedList() {
    if (A.iall) return A.interested;
    const d = A.idate || U.istDate(0);
    // An entry whose server time has not arrived yet (createdMs = 0) is brand new, so it counts as today.
    return A.interested.filter((p) => (createdMs(p) ? istDay(createdMs(p)) : U.istDate(0)) === d);
  }
  function interestedTab() {
    const d = A.idate || U.istDate(0);
    const list = interestedList();
    return `<div class="box row wrap" style="gap:8px;align-items:center">
        <b>Date</b><input type="date" id="idate" value="${d}" max="${U.istDate(0)}" style="width:auto">
        <button class="btn sm light" data-act="int-today">Today</button>
        <button class="btn sm ${A.iall ? "" : "ghost"}" data-act="int-all">All dates</button></div>
      <div class="row mt-s" style="justify-content:space-between"><b>${list.length} interested${A.iall ? " (all dates)" : " on " + d}</b>${list.length ? `<button class="btn sm ghost" data-act="csv-int">Download CSV</button>` : ""}</div>`
      + (list.length ? list.map((p) => personCard(p, "Interested on " + dayText(p))).join("")
        : `<div class="box muted mt-s">${A.interested.length ? "No one on this date. Pick another date or tap All dates." : `No one has tapped "I'm interested" yet. It appears on the customer home page while every category is Coming soon.`}</div>`);
  }
  async function loadCustomers() {
    try {
      const s = await getDocs(collection(db, "users"));
      A.customers = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => createdMs(y) - createdMs(x));
    } catch (e) { console.error(e); A.customers = []; toast("Could not load customers"); }
    if (A.tab === "customers") render();
  }
  function filteredCustomers() {
    const q = A.cq.trim().toLowerCase();
    return (A.customers || []).filter((c) => !q || (c.name || "").toLowerCase().includes(q) || (c.phone || "").includes(q));
  }
  function customersListHtml() {
    const list = filteredCustomers();
    return `<div class="muted small mt-s">${list.length} of ${A.customers.length} customers</div>` + list.map((c) => personCard({ name: c.name, phone: c.phone, address: c.address, lat: c.address?.lat ?? null, lng: c.address?.lng ?? null }, "Signed up " + dayText(c))).join("");
  }
  function customersTab() {
    if (A.customers === null) return `<div class="box muted">Loading customers…</div>`;
    return `<div class="row mt-s" style="gap:8px"><input id="cq" type="search" placeholder="Search name or phone" value="${esc(A.cq)}" style="flex:1">
      <button class="btn sm ghost" data-act="customers-reload">Refresh</button><button class="btn sm ghost" data-act="csv-cust">CSV</button></div>
      <div id="clist">${customersListHtml()}</div>`;
  }
  $content.addEventListener("change", (e) => {
    if (e.target.id !== "idate" || !e.target.value) return;
    A.idate = e.target.value; A.iall = false; render();
  });
  $content.addEventListener("input", (e) => {
    if (e.target.id !== "cq") return;
    A.cq = e.target.value;
    const el = document.getElementById("clist"); if (el) el.innerHTML = customersListHtml();
  });
  function downloadPeople(name, list) {
    if (!list.length) return toast("Nothing to download");
    const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const rows = list.map((p) => [p.name, U.cleanPhone(p.phone || ""), addrText(p), areaLabel(p.lat !== undefined ? p : { lat: p.address?.lat, lng: p.address?.lng }), dayText(p)].map(q).join(","));
    const blob = new Blob(["\ufeff" + [["Name", "Phone", "Address", "Delivery area", "Date"].map(q).join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `taajify-${name}.csv`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ------------------------------------------------------------ CSV download (orders of the selected date, as of now)
  function downloadCsv(src, date) {
    const list = [...src].sort((x, y) => createdMs(x) - createdMs(y));
    if (!list.length) return toast("No orders for this date");
    const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const head = ["Order no", "Status", "Delivery date", "Slot", "Customer", "Phone", "Address", "Items", "Delivery charge", "Total", "Payment method", "Payment status", "UTR", "Screenshot given", "Remarks", "Cancel reason", "Delivery partner", "Ordered at"];
    const rows = list.map((o) => {
      const a = o.address || {};
      const p = o.payment || {};
      return [U.shortId(o.id), STATUS[o.status] || o.status, o.deliveryDate, o.deliverySlot, o.customerName, o.phone,
        [a.room, a.area, a.landmark].filter(Boolean).join(", "),
        (o.items || []).map((i) => `${i.nameEn || i.nameBn} ${gramsLabel(i.grams)} = ${i.amount}`).join("; "),
        o.deliveryCharge, o.total, PAY_METHOD[p.method] || p.method, p.status === "not_received" ? "Not received" : p.status, p.utr || "", p.proof ? "Yes" : "",
        o.remarks || "", o.cancelReason ? CANCEL_REASON_EN[o.cancelReason] || o.cancelReason : "", o.deliveryPartnerName || "", timeLabel(createdMs(o))].map(q).join(",");
    });
    const blob = new Blob(["\ufeff" + [head.map(q).join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `taajify-orders-${date}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }

  // ------------------------------------------------------------ categories tab
  function categoriesTab() {
    const st = A.settings.catStatus || {};
    return `<h3 style="margin:10px 0">Categories</h3>
      ${Object.entries(CATEGORIES).map(([k, l]) => {
        const soon = st[k] === "soon";
        const n = A.fish.filter((f) => (f.category || "fish") === k).length;
        return `<div class="box row between wrap">
          <div><b>${l}</b><div class="muted small">${n} item(s)</div></div>
          <div class="seg">
            <button class="chip ${soon ? "" : "on"}" data-act="catstat" data-k="${k}" data-v="live">Order live</button>
            <button class="chip ${soon ? "on" : ""}" data-act="catstat" data-k="${k}" data-v="soon">Coming soon</button>
          </div></div>`;
      }).join("")}
      <div class="muted small mt-s">Order live: customers can add the items to the cart. Coming soon: every item of that category shows a grey "Coming soon" button.</div>
      <div class="box mt-s"><h3>Category photos</h3>
        <div class="muted small">The round photo shown on the left of each category tab on the customer home page. No photo = a small icon.</div>
        ${[["all", "All"], ...Object.entries(CATEGORIES)].map(([k, l]) => { const im = (A.settings.catPhotos || {})[k] || ""; return `<div class="photoslot">
          ${im ? `<img class="thumb" style="width:52px;height:52px;border-radius:50%;object-fit:cover" src="${esc(im)}" alt="">` : '<div class="thumb" style="width:52px;height:52px;border-radius:50%"></div>'}
          <div><b>${l}</b><br><input id="cp-${k}" type="file" accept="image/*" style="width:96px;font-size:11px">
          ${im ? `<button type="button" class="btn sm ghost" data-act="catphoto-clear" data-k="${k}">Remove</button>` : ""}</div></div>`; }).join("")}</div>
      <div class="box mt-s"><h3>Category colours</h3>
        <div class="muted small">Colours of the selected category tab on the customer home page.</div>
        <div class="row wrap mt-s"><label class="grow">Fill (inside the shape)<br><input type="color" id="cc-fill" value="${A.settings.catFill || "#e9f4fc"}" style="width:64px;height:36px;padding:2px"></label>
        <label class="grow">Outline (thin line)<br><input type="color" id="cc-line" value="${A.settings.catLine || "#86bde6"}" style="width:64px;height:36px;padding:2px"></label>
        <label class="grow">Main colour (home page top)<br><input type="color" id="cc-main" value="${/^#[0-9a-fA-F]{6}$/.test(A.settings.themeTop || "") ? A.settings.themeTop : "#d9f0d4"}" style="width:64px;height:36px;padding:2px"></label>
        <label class="grow">Items background<br><input type="color" id="cc-bg" value="${A.settings.catBg || "#e9f4fc"}" style="width:64px;height:36px;padding:2px"></label></div>
        <div class="muted small mt-s">Main colour fades from deep at the top of the home page to the page background going down. Fill fades from deep (top of the tab) to light, then the items background starts light and gets deeper towards the bottom.</div>
        <button type="button" class="btn sm ghost mt-s" data-act="catcolor-reset">Reset colours</button></div>`;
  }

  // ------------------------------------------------------------ cancelled tab
  function cancelledTab() {
    const ms = (o) => o.cancelledAt?.toMillis?.() ?? createdMs(o);
    const list = [...A.cancelled].sort((a, b) => ms(b) - ms(a));
    return `<div class="row between"><h3 style="margin:10px 0">Cancelled orders</h3><span class="muted small">${list.length} total</span></div>
      ${list.length ? list.map(orderCard).join("") : '<div class="box center">No cancelled orders</div>'}`;
  }

  // ------------------------------------------------------------ settings tab
  function settingsTab() {
    const s = A.settings;
    const closed = [...(s.closedDates || [])].sort();
    return `<div class="box"><h3>Settings</h3>
        <label class="row"><input type="checkbox" id="s-open" ${s.bookingOpen === false ? "" : "checked"}> New bookings are open</label>
        <div class="row"><div class="grow"><label class="f">Delivery charge (₹)</label><input id="s-del" type="number" min="0" value="${s.deliveryCharge}"></div>
          <div class="grow"><label class="f">UPI in advance above (₹)</label><input id="s-pre" type="number" min="0" value="${s.prepaidThreshold}"></div></div>
        <label class="f">Your UPI ID (e.g. name@okhdfcbank)</label><input id="s-upi" type="text" value="${esc(s.upiId)}">
        <label class="f">WhatsApp number (for customers, 10 digits)</label><input id="s-wa" type="tel" value="${esc(s.whatsapp)}">
        <h3 class="mt">Delivery area</h3>
        <div class="muted small">Customers outside this circle cannot save an address or order.</div>
        <div class="row"><div class="grow"><label class="f">Radius (km, 0 = no limit)</label><input id="s-rad" type="number" min="0" step="0.5" value="${s.deliveryRadiusKm}"></div></div>
        <div class="row"><div class="grow"><label class="f">Centre latitude</label><input id="s-lat" type="number" step="any" value="${s.centerLat}"></div>
          <div class="grow"><label class="f">Centre longitude</label><input id="s-lng" type="number" step="any" value="${s.centerLng}"></div></div>
        <button class="btn sm ghost mt-s" data-act="center-here">📍 Set centre from my current location</button>
        <button class="btn green block mt" data-act="settings-save">Save</button></div>
      <div class="box"><h3>Home banner photos</h3>
        <div class="muted small">Up to 3 photos. They slide on the customer home page above the search box. No photo = no banner. A wide photo (about 16:7) looks best.</div>
        ${[0, 1, 2].map((n) => { const im = (s.banners || [])[n] || ""; return `<div class="photoslot">
          ${im ? `<img class="thumb" style="width:120px;height:52px" src="${esc(im)}" alt="">` : '<div class="thumb" style="width:120px;height:52px"></div>'}
          <div><input id="bn-${n}" type="file" accept="image/*" style="width:96px;font-size:11px">
          ${im ? `<button type="button" class="btn sm ghost" data-act="banner-clear" data-n="${n}">Remove</button>` : ""}</div></div>`; }).join("")}</div>
      <div class="box"><h3>Closed dates</h3>
        <div class="muted small">Customers cannot book for these dates.</div>
        <div class="row mt-s"><input type="date" id="s-closed" min="${U.istDate(1)}" style="width:auto"><button class="btn sm" data-act="closed-add">Add</button></div>
        <div class="chips mt-s">${closed.length ? closed.map((d) =>
          `<button class="chip on" data-act="closed-del" data-v="${d}">${dateLabel(d)} ✕</button>`).join("") : '<span class="muted small">No closed dates</span>'}</div></div>`;
  }

  async function saveSettings() {
    const upi = document.getElementById("s-upi").value.trim();
    if (upi && !/^[\w.\-]{2,}@[A-Za-z0-9.\-]{2,}$/.test(upi)) return toast("Invalid UPI ID");
    const data = {
      bookingOpen: document.getElementById("s-open").checked,
      deliveryCharge: Math.max(0, Number(document.getElementById("s-del").value) || 0),
      prepaidThreshold: Math.max(0, Number(document.getElementById("s-pre").value) || 0),
      upiId: upi, whatsapp: U.cleanPhone(document.getElementById("s-wa").value),
      deliveryRadiusKm: Math.max(0, Number(document.getElementById("s-rad").value) || 0),
      centerLat: Number(document.getElementById("s-lat").value) || U.DEFAULT_SETTINGS.centerLat,
      centerLng: Number(document.getElementById("s-lng").value) || U.DEFAULT_SETTINGS.centerLng
    };
    try { await setDoc(doc(db, "settings", "app"), data, { merge: true }); toast("Settings saved"); }
    catch (e) { console.error(e); toast("Could not save"); }
  }
  async function saveBanner(n, url) {
    const arr = [...(A.settings.banners || []), "", "", ""].slice(0, 3);
    arr[n] = url;
    if (arr.join("").length > 800000) return toast("Photos are too large, use smaller ones");
    try { await setDoc(doc(db, "settings", "app"), { banners: arr }, { merge: true }); toast("Banner saved"); }
    catch (e) { console.error(e); toast("Could not save"); }
  }
  async function addBanner(n, file) {
    try { saveBanner(n, await U.resizeImage(file, 1000, 0.75)); } catch (e) { toast("Could not read the image"); }
  }
  async function saveCatColor(data) {
    try { await setDoc(doc(db, "settings", "app"), data, { merge: true }); toast("Colour saved"); }
    catch (e) { console.error(e); toast("Could not save"); }
  }
  async function saveCatPhoto(k, url) {
    try { await setDoc(doc(db, "settings", "app"), { catPhotos: { [k]: url } }, { merge: true }); toast("Photo saved"); }
    catch (e) { console.error(e); toast("Could not save"); }
  }
  async function addCatPhoto(k, file) {
    try {
      const url = await cropPhoto(file, { round: true, out: 240, maxLen: 40000 });
      if (url) saveCatPhoto(k, url);
    } catch (e) { toast("Could not read the image"); }
  }
  async function setClosedDates(list) {
    try { await setDoc(doc(db, "settings", "app"), { closedDates: list }, { merge: true }); }
    catch (e) { console.error(e); toast("Could not save"); }
  }

  // ------------------------------------------------------------ order actions
  function deliveryDoc(o, uid, name) {
    return {
      orderId: o.id, partnerUid: uid, partnerName: name, customerUid: o.uid,
      customerName: o.customerName, phone: o.phone, address: o.address,
      items: (o.items || []).map((i) => ({ nameBn: i.nameBn, nameEn: i.nameEn || "", grams: i.grams })),
      deliveryDate: o.deliveryDate, deliverySlot: o.deliverySlot, status: o.status,
      remarks: o.remarks || "", collect: U.collectAmount(o), payState: U.payState(o), updatedAt: serverTimestamp()
    };
  }
  const find = (id) => A.delivered.find((o) => o.id === id) || A.todayOrders.find((o) => o.id === id) || A.orders.find((o) => o.id === id) || A.cancelled.find((o) => o.id === id) || A.future.find((o) => o.id === id);

  async function setStatus(id, status) {
    const o = find(id);
    if (!o) return;
    const patch = { status };
    if (status === "delivered") patch.deliveredAt = serverTimestamp();
    if (status === "cancelled") patch.cancelledAt = serverTimestamp();
    try {
      const b = writeBatch(db);
      b.update(doc(db, "orders", id), patch);
      if (o.deliveryPartnerUid) b.update(doc(db, "deliveries", id), { ...patch, updatedAt: serverTimestamp() });
      await b.commit();
    } catch (e) { console.error(e); toast("Status was not changed"); render(); }
  }

  async function setPayStatus(id, v) {
    const o = find(id);
    if (!o) return;
    const status = v === "paid" ? "paid" : v === "not_received" ? "not_received" : (o.payment?.method === "upi_now" ? "submitted" : "pending");
    try {
      const b = writeBatch(db);
      b.update(doc(db, "orders", id), { "payment.status": status });
      if (o.deliveryPartnerUid) {
        b.update(doc(db, "deliveries", id), { collect: U.collectAmount({ ...o, payment: { ...o.payment, status } }), payState: U.payState({ ...o, payment: { ...o.payment, status } }) });
      }
      await b.commit();
    } catch (e) { console.error(e); toast("Could not save"); }
  }

  async function assign(id, uid) {
    const o = find(id);
    if (!o) return;
    try {
      const b = writeBatch(db);
      if (!uid) {
        b.update(doc(db, "orders", id), { deliveryPartnerUid: null, deliveryPartnerName: null });
        if (o.deliveryPartnerUid) b.delete(doc(db, "deliveries", id));
      } else {
        const p = A.partners.find((x) => x.id === uid);
        b.update(doc(db, "orders", id), { deliveryPartnerUid: uid, deliveryPartnerName: p ? p.name : "" });
        b.set(doc(db, "deliveries", id), deliveryDoc(o, uid, p ? p.name : ""));
      }
      await b.commit();
      toast(uid ? "Partner assigned" : "Partner removed");
    } catch (e) { console.error(e); toast("Could not save"); render(); }
  }

  async function bulkMarket() {
    const targets = A.orders.filter((o) => o.status === "placed");
    if (!targets.length || !confirm(`Mark ${targets.length} orders as "At the market"?`)) return;
    try {
      const b = writeBatch(db);
      targets.forEach((o) => {
        b.update(doc(db, "orders", o.id), { status: "at_market" });
        if (o.deliveryPartnerUid) b.update(doc(db, "deliveries", o.id), { status: "at_market", updatedAt: serverTimestamp() });
      });
      await b.commit();
      toast("Done");
    } catch (e) { console.error(e); toast("Failed"); }
  }

  function copyList() {
    const agg = U.aggregateFish(A.orders);
    const text = `Taajify market list – ${dateLabel(A.date)}\n` +
      agg.map((r) => `${r.nameBn}${r.nameEn ? " (" + r.nameEn + ")" : ""} – ${gramsLabel(r.grams)}`).join("\n");
    navigator.clipboard?.writeText(text).then(() => toast("List copied"));
  }

  // ------------------------------------------------------------ events
  function setDate(d) { A.date = d; subOrders(); render(); }
  const shiftDate = (n) => {
    const [y, m, d] = A.date.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  };

  function onClick(e) {
    const t = e.target.closest("[data-act]");
    if (!t || t.tagName === "SELECT" || t.tagName === "INPUT") return;
    const d = t.dataset;
    switch (d.act) {
      case "tab": A.tab = d.v; if (d.v === "future") subFuture(); if (d.v === "delivered") subDelivered(); if (d.v === "customers") loadCustomers(); render(); break;
      case "customers-reload": loadCustomers(); break;
      case "csv-int": downloadPeople("interested", interestedList()); break;
      case "int-today": A.idate = ""; A.iall = false; render(); break;
      case "int-all": A.iall = !A.iall; render(); break;
      case "csv-cust": downloadPeople("customers", filteredCustomers()); break;
      case "shift": setDate(shiftDate(Number(d.n))); break;
      case "today": setDate(U.istDate(Number(d.n))); break;
      case "toggle-date": {
        const set = new Set(A.settings.closedDates || []);
        if (set.has(A.date)) set.delete(A.date); else set.add(A.date);
        setClosedDates([...set]); break;
      }
      case "copy-list": copyList(); break;
      case "bulk-market": bulkMarket(); break;
      case "fish-seed": seedFish(); break;
      case "fish-new": openFishForm(null); break;
      case "fish-edit": openFishForm(d.id); break;
      case "fish-optimize": optimizePhotos(); break;
      case "photo-clear": {
        A.formImgs[Number(d.n)] = "";
        const p = document.getElementById("pv-" + d.n); if (p) { p.src = ""; p.classList.add("hidden"); }
        const fi = document.getElementById("pf-" + d.n); if (fi) fi.value = "";
        break;
      }
      case "future-reset": A.fPick = ""; render(); break;
      case "fish-cancel": document.getElementById("fishform")?.remove(); break;
      case "fish-save": saveFish(d.id || null); break;
      case "fish-del": {
        const f = A.fish.find((x) => x.id === d.id);
        if (f && confirm(`Delete "${f.nameBn}"?`)) deleteDoc(doc(db, "fish", d.id)).catch(() => toast("Could not delete"));
        break;
      }
      case "partner-toggle": {
        const p = A.partners.find((x) => x.id === d.id);
        if (p) updateDoc(doc(db, "roles", p.id), { active: p.active === false }).catch(() => toast("Could not save"));
        break;
      }
      case "refunded":
        updateDoc(doc(db, "orders", d.id), { "payment.status": "refunded", "payment.refundedAt": serverTimestamp() }).then(() => toast("Refund marked")).catch(() => toast("Could not save"));
        break;
      case "void":
        if (confirm("Mark as no refund needed?")) updateDoc(doc(db, "orders", d.id), { "payment.status": "void" }).catch(() => toast("Could not save"));
        break;
      case "csv": downloadCsv(A.orders, A.date); break;
      case "csv-del": downloadCsv(A.delivered.filter((o) => o.status === "delivered"), A.dDate); break;
      case "dshift": A.dDate = U.addDays(A.dDate, Number(d.n)); subDelivered(); render(); break;
      case "dtoday": A.dDate = U.istDate(0); subDelivered(); render(); break;
      case "mcat": A.mCat = d.v; render(); break;
      case "catcolor-reset": saveCatColor({ catFill: "#e9f4fc", catLine: "#86bde6", catBg: "#e9f4fc", themeTop: "" }); break;
      case "catphoto-clear": saveCatPhoto(d.k, ""); break;
      case "banner-clear": saveBanner(Number(d.n), ""); break;
      case "catstat":
        setDoc(doc(db, "settings", "app"), { catStatus: { [d.k]: d.v } }, { merge: true }).catch(() => toast("Could not save"));
        break;
      case "pdoc-view": {
        const src = (A.pdocs[d.id] || {})[d.k];
        if (!src) break;
        const ov = document.createElement("div");
        ov.className = "overlay";
        ov.innerHTML = `<div class="sheet" style="text-align:center"><img src="${esc(src)}" style="max-width:100%;max-height:75vh" alt=""><div class="mt"><button class="btn ghost">Close</button></div></div>`;
        ov.addEventListener("click", () => ov.remove());
        document.body.appendChild(ov);
        break;
      }
      case "pdoc-del":
        if (confirm("Remove this photo?")) setDoc(doc(db, "partnerDocs", d.id), { [d.k]: "" }, { merge: true }).catch((e) => { console.error(e); toast("Could not remove"); });
        break;
      case "proof": {
        const o = find(d.id);
        if (!o?.payment?.proof) break;
        const ov = document.createElement("div");
        ov.className = "overlay";
        ov.innerHTML = `<div class="sheet" style="text-align:center"><img src="${esc(o.payment.proof)}" style="max-width:100%;max-height:75vh" alt=""><div class="mt"><button class="btn ghost">Close</button></div></div>`;
        ov.addEventListener("click", () => ov.remove());
        document.body.appendChild(ov);
        break;
      }
      case "settings-save": saveSettings(); break;
      case "center-here":
        if (!navigator.geolocation) return toast("Location not supported");
        navigator.geolocation.getCurrentPosition((p) => {
          document.getElementById("s-lat").value = p.coords.latitude.toFixed(6);
          document.getElementById("s-lng").value = p.coords.longitude.toFixed(6);
          toast("Centre set. Press Save.");
        }, () => toast("Could not get location"), { enableHighAccuracy: true, timeout: 15000 });
        break;
      case "closed-add": {
        const v = document.getElementById("s-closed").value;
        if (!v) return toast("Pick a date");
        setClosedDates([...new Set([...(A.settings.closedDates || []), v])]);
        break;
      }
      case "closed-del": setClosedDates((A.settings.closedDates || []).filter((x) => x !== d.v)); break;
    }
  }

  function onChange(e) {
    const t = e.target;
    if (t.id === "date" && t.value) { setDate(t.value); return; }
    if (t.id === "ddate" && t.value) { A.dDate = t.value; subDelivered(); render(); return; }
    if (t.id === "cc-fill") { saveCatColor({ catFill: t.value }); return; }
    if (t.id === "cc-main") { saveCatColor({ themeTop: t.value }); return; }
    if (t.id === "cc-bg") { saveCatColor({ catBg: t.value }); return; }
    if (t.id === "cc-line") { saveCatColor({ catLine: t.value }); return; }
    if (t.id && t.id.startsWith("cp-") && t.files && t.files[0]) { addCatPhoto(t.id.slice(3), t.files[0]); return; }
    if (t.id && t.id.startsWith("bn-") && t.files && t.files[0]) { addBanner(Number(t.id.slice(3)), t.files[0]); return; }
    if (t.dataset && t.dataset.pdoc && t.files && t.files[0]) { const [uid, k] = t.dataset.pdoc.split("|"); savePartnerDoc(uid, k, t.files[0]); return; }
    if (t.id === "fdate") { A.fPick = t.value || ""; render(); return; }
    const d = t.dataset || {};
    if (d.act === "status") setStatus(d.id, t.value);
    else if (d.act === "paystat") setPayStatus(d.id, t.value);
    else if (d.act === "pcash") updateDoc(doc(db, "orders", d.id), { partnerCash: t.value }).catch((e) => { console.error(e); toast("Could not save"); });
    else if (d.act === "assign") assign(d.id, t.value);
    else if (d.act === "price") {
      const n = Number(t.value);
      if (!(n > 0)) { toast("Enter a valid price"); render(); return; }
      updateDoc(doc(db, "fish", d.id), { pricePerKg: n }).then(() => toast("Price updated")).catch(() => toast("Could not save"));
    } else if (d.act === "avail") {
      updateDoc(doc(db, "fish", d.id), { available: t.checked }).catch(() => toast("Could not save"));
    }
  }

  function onSubmit(e) {
    if (e.target.id === "partner-form") { e.preventDefault(); addPartner(); }
  }

  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("submit", onSubmit);
  U.registerSW();
  render();

  return () => {
    A.unsubs.forEach((u) => u());
    if (A.orderUnsub) A.orderUnsub();
    if (A.futureUnsub) A.futureUnsub();
    if (A.delUnsub) A.delUnsub();
    document.removeEventListener("click", onClick);
    document.removeEventListener("change", onChange);
    document.removeEventListener("submit", onSubmit);
    document.removeEventListener("focusout", onFocusOut);
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("pointerup", onPointerUp, true);
    document.removeEventListener("pointercancel", onPointerUp, true);
    document.getElementById("fishform")?.remove();
  };
}
