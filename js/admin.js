// Admin panel: orders by date with live totals, fish + prices, delivery partners, settings, refunds.
import {
  db, auth, signOut, createSecondaryAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, writeBatch, serverTimestamp
} from "./fb.js";
import * as U from "./util.js";
import { startGate } from "./gate.js";

const { esc, rs, gramsLabel, toast } = U;
const root = document.getElementById("app");

startGate({ root, role: "admin", title: "অ্যাডমিন লগ ইন", onReady: initAdmin });

const DEFAULT_FISH = [
  { nameBn: "রুই", nameEn: "Rui", pricePerKg: 180, sizeNote: "ওজন ~1.2 কেজি+", available: true },
  { nameBn: "কাতলা", nameEn: "Katla", pricePerKg: 250, sizeNote: "ওজন ~1.7 কেজি+", available: true },
  { nameBn: "ইলিশ", nameEn: "Hilsa", pricePerKg: 800, sizeNote: "ওজন ~700 গ্রাম+", available: true },
  // Prices not known yet: hidden from customers until the admin sets a price and ticks "available".
  { nameBn: "মাগুর", nameEn: "Magur", pricePerKg: 0, sizeNote: "", available: false },
  { nameBn: "বাটা", nameEn: "Bata", pricePerKg: 0, sizeNote: "", available: false }
];

const createdMs = (o) => o.createdAt?.toMillis?.() ?? 0;
const timeLabel = (ms) => ms ? new Date(ms).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }) : "";
const defaultDate = () => (U.istHour() < 12 ? U.istDate(0) : U.istDate(1));

function initAdmin() {
  const A = {
    tab: "orders", date: defaultDate(),
    orders: [], fish: [], settings: { ...U.DEFAULT_SETTINGS }, partners: [], cancelled: [],
    dirty: false, orderUnsub: null, unsubs: []
  };

  root.className = "app wide";
  root.innerHTML = `
    <div class="topbar"><img class="wm" src="images/wordmark.png" alt="Taajify">
      <div class="row"><span class="muted small">অ্যাডমিন</span><button class="btn sm ghost" id="logout">লগ আউট</button></div></div>
    <div class="atabs" id="tabs"></div>
    <div id="content"></div>`;
  document.getElementById("logout").onclick = () => { if (confirm("লগ আউট করবেন?")) signOut(auth); };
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
  A.unsubs.push(onSnapshot(query(collection(db, "orders"), where("status", "==", "cancelled")), (s) => {
    A.cancelled = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    softRender();
  }, err));
  function subOrders() {
    if (A.orderUnsub) A.orderUnsub();
    A.orderUnsub = onSnapshot(query(collection(db, "orders"), where("deliveryDate", "==", A.date)), (s) => {
      A.orders = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      softRender();
    }, err);
  }
  subOrders();

  // ------------------------------------------------------------ rendering
  function refundList() {
    return A.cancelled.filter((o) => o.payment?.method === "upi_now" && ["submitted", "paid"].includes(o.payment?.status))
      .sort((a, b) => createdMs(b) - createdMs(a));
  }

  function render() {
    A.dirty = false;
    const rc = refundList().length;
    const tabs = [["orders", "অর্ডার"], ["fish", "মাছ ও দাম"], ["partners", "ডেলিভারি পার্টনার"], ["refunds", "রিফান্ড"], ["settings", "সেটিংস"]];
    $tabs.innerHTML = tabs.map(([k, l]) =>
      `<button class="${A.tab === k ? "on" : ""}" data-act="tab" data-v="${k}">${l}${k === "refunds" && rc ? `<span class="cnt">${rc}</span>` : ""}</button>`).join("");
    $content.innerHTML = { orders: ordersTab, fish: fishTab, partners: partnersTab, refunds: refundsTab, settings: settingsTab }[A.tab]();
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
  function payLine(o) {
    const p = o.payment || {};
    const m = U.PAY_METHOD[p.method] || p.method || "";
    if (p.status === "paid") return `${m} · <span class="badge delivered">পেমেন্ট পাওয়া গেছে</span>`;
    if (p.method === "upi_now") return `${m} · <span class="badge warn">যাচাই বাকি</span> UTR: <b>${esc(p.utr)}</b>`;
    return `${m} · ${o.codCollected ? '<span class="badge">ডেলিভারি বয় টাকা নিয়েছে</span>' : '<span class="badge warn">টাকা বাকি</span>'}`;
  }

  function orderCard(o) {
    const cancelled = o.status === "cancelled";
    const a = o.address || {};
    const phone = U.cleanPhone(o.phone);
    const partners = A.partners.filter((p) => p.active !== false);
    const hasCurrent = !o.deliveryPartnerUid || partners.some((p) => p.id === o.deliveryPartnerUid);
    const paid = o.payment?.status === "paid";
    return `<div class="ocard ${cancelled ? "cancelled" : ""}">
      <div class="hd"><div><b>#${U.shortId(o.id)}</b> · <b>${esc(o.customerName)}</b>
        <span class="muted small">· ${esc(o.deliverySlot)} · অর্ডার ${timeLabel(createdMs(o))}</span></div>
        <span class="badge ${cancelled ? "cancelled" : o.status === "delivered" ? "delivered" : ""}">${U.STATUS[o.status] || o.status}</span></div>
      <div class="row wrap mt-s small">
        <a href="tel:${phone}">📞 ${esc(o.phone)}</a>
        <a target="_blank" rel="noopener" href="https://wa.me/91${phone}">WhatsApp</a>
        <a target="_blank" rel="noopener" href="${esc(U.mapsView(a))}">📍 ম্যাপ</a>
      </div>
      <div class="small mt-s"><span class="pill">${esc(a.type || "")}</span> ${esc(a.room || "")}, ${esc(a.area || "")}${a.landmark ? " (" + esc(a.landmark) + ")" : ""}</div>
      <div class="mt-s">${(o.items || []).map((i) =>
        `<div class="line"><span>${esc(i.nameBn)} <span class="muted">· ${gramsLabel(i.grams)} × ${rs(i.pricePerKg)}</span></span><span>${rs(i.amount)}</span></div>`).join("")}
        <div class="line"><span class="muted">ডেলিভারি</span><span>${rs(o.deliveryCharge)}</span></div>
        <div class="line tot"><span>মোট</span><span>${rs(o.total)}</span></div></div>
      <div class="small mt-s">${payLine(o)}</div>
      ${o.rating ? `<div class="small mt-s">রেটিং: <span style="color:#f0a500">${"★".repeat(o.rating)}</span></div>` : ""}
      ${cancelled ? "" : `<div class="ctl">
        <select data-act="status" data-id="${o.id}">${Object.entries(U.STATUS).map(([k, l]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <select data-act="assign" data-id="${o.id}">
          <option value="">ডেলিভারি পার্টনার: কেউ না</option>
          ${partners.map((p) => `<option value="${p.id}" ${o.deliveryPartnerUid === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
          ${hasCurrent ? "" : `<option value="${o.deliveryPartnerUid}" selected>${esc(o.deliveryPartnerName || "বন্ধ করা পার্টনার")}</option>`}
        </select>
        ${paid ? `<button class="btn sm ghost" data-act="unpaid" data-id="${o.id}">পেমেন্ট আনডু</button>`
               : `<button class="btn sm green" data-act="paid" data-id="${o.id}">টাকা পেয়েছি ✓</button>`}
      </div>`}
    </div>`;
  }

  function ordersTab() {
    const d = A.date;
    const list = [...A.orders].sort((a, b) => createdMs(a) - createdMs(b));
    const active = list.filter((o) => o.status !== "cancelled");
    const agg = U.aggregateFish(list);
    const closed = (A.settings.closedDates || []).includes(d);
    const revenue = active.reduce((s, o) => s + o.total, 0);
    const pendingUpi = active.filter((o) => o.payment?.method === "upi_now" && o.payment?.status !== "paid").length;
    const placed = active.filter((o) => o.status === "placed").length;
    return `
      <div class="box row wrap">
        <button class="btn sm ghost" data-act="shift" data-n="-1">◀</button>
        <input type="date" id="date" value="${d}" style="width:auto">
        <button class="btn sm ghost" data-act="shift" data-n="1">▶</button>
        <button class="btn sm light" data-act="today" data-n="0">আজ</button>
        <button class="btn sm light" data-act="today" data-n="1">কাল</button>
        <span class="grow"></span>
        <b>${U.dateLabel(d)}</b>
      </div>
      ${closed ? `<div class="banner err row between"><span>এই তারিখের বুকিং বন্ধ আছে।</span><button class="btn sm" data-act="toggle-date">চালু করুন</button></div>`
               : `<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn sm ghost" data-act="toggle-date">এই তারিখের বুকিং বন্ধ করুন</button></div>`}
      <div class="box">
        <div class="row between"><h3 style="margin:0">বাজারের হিসাব</h3>
          <span class="muted small">${active.length}টি অর্ডার · ${rs(revenue)}</span></div>
        ${agg.length ? `<table class="t mt-s"><tr><th>মাছ</th><th class="num">মোট</th><th class="num">অর্ডার</th></tr>
          ${agg.map((r) => `<tr><td><b>${esc(r.nameBn)}</b> <span class="muted">${esc(r.nameEn || "")}</span></td>
            <td class="num"><b>${gramsLabel(r.grams)}</b></td><td class="num">${r.orders}</td></tr>`).join("")}</table>`
          : '<div class="muted mt-s">এই তারিখে এখনো কোনো অর্ডার নেই।</div>'}
        ${agg.length ? `<div class="row wrap mt">
          <button class="btn sm ghost" data-act="copy-list">লিস্ট কপি করুন</button>
          ${placed ? `<button class="btn sm" data-act="bulk-market">${placed}টি অর্ডার → "বাজারে"</button>` : ""}
        </div>` : ""}
        ${pendingUpi ? `<div class="banner mt-s">${pendingUpi}টি অর্ডারের UPI পেমেন্ট যাচাই বাকি।</div>` : ""}
      </div>
      ${list.map(orderCard).join("")}`;
  }

  // ------------------------------------------------------------ fish tab
  function fishTab() {
    if (!A.fish.length) {
      return `<div class="box center" style="padding:30px 10px">এখনো কোনো পণ্য নেই।
        <div class="row mt" style="justify-content:center">
          <button class="btn" data-act="fish-seed">রুই, কাতলা, ইলিশ, মাগুর, বাটা যোগ করুন</button>
          <button class="btn ghost" data-act="fish-new">নতুন যোগ করুন</button></div>
        <div class="muted small mt-s">(মাগুর ও বাটার দাম বসিয়ে "আছে" টিক দিন। বাকি মাছ ও সব ছবি নিজে যোগ করুন।)</div></div>`;
    }
    return `<div class="row between"><h3 style="margin:10px 0">মাছ ও দাম</h3><button class="btn sm" data-act="fish-new">+ নতুন</button></div>
      <div class="box">${A.fish.map((f) => `
        <div class="fishrow">
          ${f.image ? `<img class="thumb" src="${esc(f.image)}" alt="">` : '<div class="thumb"></div>'}
          <div class="grow"><b>${esc(f.nameBn)}</b> <span class="muted">${esc(f.nameEn || "")}</span>
            <div class="muted small">${esc(U.CATEGORIES[f.category || "fish"] || "")}${f.sizeNote ? " · " + esc(f.sizeNote) : ""}</div></div>
          <div class="row"><span>₹</span><input class="price" type="number" inputmode="decimal" min="1" step="1" value="${f.pricePerKg}" data-act="price" data-id="${f.id}"><span class="muted small">/কেজি</span></div>
          <label class="row small"><input type="checkbox" data-act="avail" data-id="${f.id}" ${f.available === false ? "" : "checked"}> আছে</label>
          <button class="btn sm ghost" data-act="fish-edit" data-id="${f.id}">এডিট</button>
          <button class="btn sm danger" data-act="fish-del" data-id="${f.id}">মুছুন</button>
        </div>`).join("")}</div>
      <div class="muted small mt-s">দাম বদলালে সঙ্গে সঙ্গে সব কাস্টমারের ফোনে বদলে যায়। যেসব অর্ডার আগে হয়ে গেছে তাদের দাম বদলায় না।</div>`;
  }

  function openFishForm(id) {
    const f = id ? A.fish.find((x) => x.id === id) : null;
    const ov = document.createElement("div");
    ov.className = "overlay";
    ov.id = "fishform";
    ov.innerHTML = `<div class="sheet">
      <h3 style="margin:0 0 6px">${f ? "পণ্য এডিট" : "নতুন পণ্য"}</h3>
      <label class="f">বাংলা নাম *</label><input id="f-bn" type="text" value="${esc(f?.nameBn || "")}">
      <label class="f">English নাম</label><input id="f-en" type="text" value="${esc(f?.nameEn || "")}">
      <div class="row"><div class="grow"><label class="f">দাম (₹ / কেজি) *</label><input id="f-price" type="number" inputmode="decimal" min="1" value="${f?.pricePerKg ?? ""}"></div>
        <div class="grow"><label class="f">ক্যাটেগরি</label><select id="f-cat">${Object.entries(U.CATEGORIES).map(([k, l]) =>
          `<option value="${k}" ${(f?.category || "fish") === k ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
      <label class="f">ওজন/সাইজ নোট (ঐচ্ছিক, যেমন: ওজন ~1.2 কেজি+)</label><input id="f-note" type="text" value="${esc(f?.sizeNote || "")}">
      <label class="f">সার্চের অন্য নাম (ঐচ্ছিক, কমা দিয়ে)</label><input id="f-alias" type="text" value="${esc((f?.aliases || []).join(", "))}">
      <label class="f">দেখানোর ক্রম (ছোট নম্বর আগে)</label><input id="f-order" type="number" value="${f?.order ?? (A.fish.length + 1)}">
      <label class="f">ছবি</label>
      ${f?.image ? `<img id="f-prev" class="thumb" style="width:90px;height:90px" src="${esc(f.image)}" alt="">` : '<img id="f-prev" class="thumb hidden" style="width:90px;height:90px" alt="">'}
      <input id="f-file" type="file" accept="image/*" class="mt-s">
      <label class="f">অথবা ছবির লিঙ্ক</label><input id="f-url" type="text" placeholder="https://… বা images/rui.jpg" value="${f?.image && !f.image.startsWith("data:") ? esc(f.image) : ""}">
      <div class="row mt"><button class="btn ghost" data-act="fish-cancel">বাদ দিন</button><button class="btn green grow" data-act="fish-save" data-id="${f ? f.id : ""}">সেভ</button></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector("#f-file").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const url = await U.resizeImage(file);
        const p = ov.querySelector("#f-prev");
        p.src = url; p.classList.remove("hidden");
        p.dataset.data = url;
      } catch (x) { toast("ছবি পড়া যায়নি"); }
    });
  }

  async function saveFish(id) {
    const g = (s) => document.querySelector("#fishform " + s);
    const nameBn = g("#f-bn").value.trim();
    const price = Number(g("#f-price").value);
    if (!nameBn) return toast("বাংলা নাম লিখুন");
    if (!(price > 0)) return toast("সঠিক দাম দিন");
    const prev = g("#f-prev");
    const urlText = g("#f-url").value.trim();
    const existing = id ? A.fish.find((x) => x.id === id) : null;
    const image = prev.dataset.data || urlText || (existing?.image && existing.image.startsWith("data:") && !urlText ? existing.image : "") || "";
    if (image.length > 700000) return toast("ছবি অনেক বড়, ছোট ছবি দিন");
    const data = {
      nameBn, nameEn: g("#f-en").value.trim(), pricePerKg: price, category: g("#f-cat").value,
      sizeNote: g("#f-note").value.trim(),
      aliases: g("#f-alias").value.split(",").map((s) => s.trim()).filter(Boolean),
      order: Number(g("#f-order").value) || 999, image
    };
    if (!id) data.available = true;
    try {
      const ref = id ? doc(db, "fish", id) : doc(collection(db, "fish"));
      await setDoc(ref, data, { merge: true });
      document.getElementById("fishform")?.remove();
      toast("সেভ হয়েছে");
    } catch (e) { console.error(e); toast("সেভ হয়নি"); }
  }

  async function seedFish() {
    const b = writeBatch(db);
    DEFAULT_FISH.forEach((f, i) => b.set(doc(collection(db, "fish")), { ...f, category: "fish", aliases: [], image: "", order: i + 1 }));
    await b.commit();
    toast("৯টা মাছ যোগ হয়েছে");
  }

  // ------------------------------------------------------------ partners tab
  function partnersTab() {
    return `<div class="box"><h3>নতুন ডেলিভারি পার্টনার</h3>
        <form id="partner-form">
          <label class="f">নাম</label><input id="p-name" type="text" required>
          <label class="f">মোবাইল নম্বর (এটাই লগ ইন আইডি)</label><input id="p-phone" type="tel" inputmode="numeric" required>
          <label class="f">পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label><input id="p-pw" type="text" minlength="6" required>
          <button class="btn green block mt" type="submit">পার্টনার যোগ করুন</button>
        </form>
        <div class="muted small mt-s">পার্টনার <b>delivery.html</b> পেজে এই নম্বর আর পাসওয়ার্ড দিয়ে ঢুকবে।</div></div>
      <div class="box"><h3>পার্টনার তালিকা</h3>
        ${A.partners.length ? A.partners.map((p) => `<div class="fishrow">
          <div class="grow"><b>${esc(p.name)}</b> <span class="muted">${esc(p.phone || "")}</span></div>
          <span class="badge ${p.active === false ? "cancelled" : ""}">${p.active === false ? "বন্ধ" : "চালু"}</span>
          <button class="btn sm ghost" data-act="partner-toggle" data-id="${p.id}">${p.active === false ? "চালু করুন" : "বন্ধ করুন"}</button></div>`).join("")
          : '<div class="muted">এখনো কেউ নেই</div>'}</div>`;
  }

  async function addPartner() {
    const name = document.getElementById("p-name").value.trim();
    const phone = U.cleanPhone(document.getElementById("p-phone").value);
    const pw = document.getElementById("p-pw").value;
    if (!name || !U.validPhone(phone)) return toast("নাম আর সঠিক নম্বর দিন");
    if (pw.length < 6) return toast("পাসওয়ার্ড কমপক্ষে ৬ অক্ষর");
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
      toast("পার্টনার যোগ হয়েছে");
      document.getElementById("partner-form").reset();
    } catch (e) {
      console.error(e);
      toast(e.code === "auth/invalid-credential" ? "এই নম্বরে অন্য পাসওয়ার্ডে অ্যাকাউন্ট আছে" : U.authErrorText(e));
    }
    btn.disabled = false;
  }

  // ------------------------------------------------------------ refunds tab
  function refundsTab() {
    const list = refundList();
    return `<h3 style="margin:10px 0">রিফান্ড বাকি</h3>
      ${list.length ? list.map((o) => `<div class="ocard">
        <div class="hd"><div><b>#${U.shortId(o.id)}</b> · <b>${esc(o.customerName)}</b></div><b>${rs(o.total)}</b></div>
        <div class="row wrap mt-s small"><a href="tel:${U.cleanPhone(o.phone)}">📞 ${esc(o.phone)}</a>
          <a target="_blank" rel="noopener" href="https://wa.me/91${U.cleanPhone(o.phone)}">WhatsApp</a>
          <span>UTR: <b>${esc(o.payment.utr)}</b></span><span class="muted">${U.dateLabel(o.deliveryDate)}</span></div>
        <div class="ctl"><button class="btn sm green" data-act="refunded" data-id="${o.id}">ফেরত দিয়েছি ✓</button>
          <button class="btn sm ghost" data-act="void" data-id="${o.id}">টাকা আসেনি, ফেরতের দরকার নেই</button></div>
      </div>`).join("") : '<div class="box center">কোনো রিফান্ড বাকি নেই 🎉</div>'}
      <div class="muted small mt-s">ক্যান্সেল হওয়া অর্ডারে যদি কাস্টমার আগে UPI-তে টাকা পাঠিয়ে থাকে, তাহলে এখানে দেখাবে। নিজের UPI অ্যাপ থেকে টাকা ফেরত দিয়ে এখানে চিহ্ন দিন।</div>`;
  }

  // ------------------------------------------------------------ settings tab
  function settingsTab() {
    const s = A.settings;
    const closed = [...(s.closedDates || [])].sort();
    return `<div class="box"><h3>সেটিংস</h3>
        <label class="row"><input type="checkbox" id="s-open" ${s.bookingOpen === false ? "" : "checked"}> নতুন বুকিং চালু আছে</label>
        <div class="row"><div class="grow"><label class="f">ডেলিভারি চার্জ (₹)</label><input id="s-del" type="number" min="0" value="${s.deliveryCharge}"></div>
          <div class="grow"><label class="f">এর বেশি অর্ডারে আগে UPI (₹)</label><input id="s-pre" type="number" min="0" value="${s.prepaidThreshold}"></div></div>
        <label class="f">তোমার UPI ID (যেমন name@okhdfcbank)</label><input id="s-upi" type="text" value="${esc(s.upiId)}">
        <label class="f">WhatsApp নম্বর (কাস্টমার যোগাযোগের জন্য, ১০ ডিজিট)</label><input id="s-wa" type="tel" value="${esc(s.whatsapp)}">
        <button class="btn green block mt" data-act="settings-save">সেভ করুন</button></div>
      <div class="box"><h3>বন্ধের তারিখ</h3>
        <div class="muted small">এই তারিখগুলোতে কাস্টমার বুক করতে পারবে না।</div>
        <div class="row mt-s"><input type="date" id="s-closed" min="${U.istDate(1)}" style="width:auto"><button class="btn sm" data-act="closed-add">যোগ করুন</button></div>
        <div class="chips mt-s">${closed.length ? closed.map((d) =>
          `<button class="chip on" data-act="closed-del" data-v="${d}">${U.dateLabel(d)} ✕</button>`).join("") : '<span class="muted small">কোনো বন্ধের তারিখ নেই</span>'}</div></div>`;
  }

  async function saveSettings() {
    const upi = document.getElementById("s-upi").value.trim();
    if (upi && !/^[\w.\-]{2,}@[A-Za-z0-9.\-]{2,}$/.test(upi)) return toast("UPI ID ঠিক নয়");
    const data = {
      bookingOpen: document.getElementById("s-open").checked,
      deliveryCharge: Math.max(0, Number(document.getElementById("s-del").value) || 0),
      prepaidThreshold: Math.max(0, Number(document.getElementById("s-pre").value) || 0),
      upiId: upi, whatsapp: U.cleanPhone(document.getElementById("s-wa").value)
    };
    try { await setDoc(doc(db, "settings", "app"), data, { merge: true }); toast("সেটিংস সেভ হয়েছে"); }
    catch (e) { console.error(e); toast("সেভ হয়নি"); }
  }
  async function setClosedDates(list) {
    try { await setDoc(doc(db, "settings", "app"), { closedDates: list }, { merge: true }); }
    catch (e) { console.error(e); toast("সেভ হয়নি"); }
  }

  // ------------------------------------------------------------ order actions
  function deliveryDoc(o, uid, name) {
    return {
      orderId: o.id, partnerUid: uid, partnerName: name, customerUid: o.uid,
      customerName: o.customerName, phone: o.phone, address: o.address,
      items: (o.items || []).map((i) => ({ nameBn: i.nameBn, nameEn: i.nameEn || "", grams: i.grams })),
      deliveryDate: o.deliveryDate, deliverySlot: o.deliverySlot, status: o.status,
      collect: U.collectAmount(o), updatedAt: serverTimestamp()
    };
  }
  const find = (id) => A.orders.find((o) => o.id === id) || A.cancelled.find((o) => o.id === id);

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
    } catch (e) { console.error(e); toast("স্ট্যাটাস বদলায়নি"); render(); }
  }

  async function setPaid(id, paid) {
    const o = find(id);
    if (!o) return;
    const status = paid ? "paid" : (o.payment?.method === "upi_now" ? "submitted" : "pending");
    try {
      const b = writeBatch(db);
      b.update(doc(db, "orders", id), { "payment.status": status });
      if (o.deliveryPartnerUid) {
        b.update(doc(db, "deliveries", id), { collect: U.collectAmount({ ...o, payment: { ...o.payment, status } }) });
      }
      await b.commit();
    } catch (e) { console.error(e); toast("সেভ হয়নি"); }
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
      toast(uid ? "পার্টনার ঠিক হয়েছে" : "পার্টনার সরানো হয়েছে");
    } catch (e) { console.error(e); toast("সেভ হয়নি"); render(); }
  }

  async function bulkMarket() {
    const targets = A.orders.filter((o) => o.status === "placed");
    if (!targets.length || !confirm(`${targets.length}টি অর্ডার "বাজারে" করবেন?`)) return;
    try {
      const b = writeBatch(db);
      targets.forEach((o) => {
        b.update(doc(db, "orders", o.id), { status: "at_market" });
        if (o.deliveryPartnerUid) b.update(doc(db, "deliveries", o.id), { status: "at_market", updatedAt: serverTimestamp() });
      });
      await b.commit();
      toast("হয়েছে");
    } catch (e) { console.error(e); toast("হয়নি"); }
  }

  function copyList() {
    const agg = U.aggregateFish(A.orders);
    const text = `Taajify বাজার লিস্ট – ${U.dateLabel(A.date)}\n` +
      agg.map((r) => `${r.nameBn}${r.nameEn ? " (" + r.nameEn + ")" : ""} – ${gramsLabel(r.grams)}`).join("\n");
    navigator.clipboard?.writeText(text).then(() => toast("লিস্ট কপি হয়েছে"));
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
      case "tab": A.tab = d.v; render(); break;
      case "shift": setDate(shiftDate(Number(d.n))); break;
      case "today": setDate(U.istDate(Number(d.n))); break;
      case "toggle-date": {
        const set = new Set(A.settings.closedDates || []);
        if (set.has(A.date)) set.delete(A.date); else set.add(A.date);
        setClosedDates([...set]); break;
      }
      case "copy-list": copyList(); break;
      case "bulk-market": bulkMarket(); break;
      case "paid": setPaid(d.id, true); break;
      case "unpaid": setPaid(d.id, false); break;
      case "fish-seed": seedFish(); break;
      case "fish-new": openFishForm(null); break;
      case "fish-edit": openFishForm(d.id); break;
      case "fish-cancel": document.getElementById("fishform")?.remove(); break;
      case "fish-save": saveFish(d.id || null); break;
      case "fish-del": {
        const f = A.fish.find((x) => x.id === d.id);
        if (f && confirm(`"${f.nameBn}" মুছে ফেলবেন?`)) deleteDoc(doc(db, "fish", d.id)).catch(() => toast("মোছা যায়নি"));
        break;
      }
      case "partner-toggle": {
        const p = A.partners.find((x) => x.id === d.id);
        if (p) updateDoc(doc(db, "roles", p.id), { active: p.active === false }).catch(() => toast("সেভ হয়নি"));
        break;
      }
      case "refunded":
        updateDoc(doc(db, "orders", d.id), { "payment.status": "refunded", "payment.refundedAt": serverTimestamp() }).then(() => toast("রিফান্ড চিহ্নিত হয়েছে")).catch(() => toast("সেভ হয়নি"));
        break;
      case "void":
        if (confirm("ফেরতের দরকার নেই বলে চিহ্নিত করবেন?")) updateDoc(doc(db, "orders", d.id), { "payment.status": "void" }).catch(() => toast("সেভ হয়নি"));
        break;
      case "settings-save": saveSettings(); break;
      case "closed-add": {
        const v = document.getElementById("s-closed").value;
        if (!v) return toast("তারিখ বেছে নিন");
        setClosedDates([...new Set([...(A.settings.closedDates || []), v])]);
        break;
      }
      case "closed-del": setClosedDates((A.settings.closedDates || []).filter((x) => x !== d.v)); break;
    }
  }

  function onChange(e) {
    const t = e.target;
    if (t.id === "date" && t.value) { setDate(t.value); return; }
    const d = t.dataset || {};
    if (d.act === "status") setStatus(d.id, t.value);
    else if (d.act === "assign") assign(d.id, t.value);
    else if (d.act === "price") {
      const n = Number(t.value);
      if (!(n > 0)) { toast("সঠিক দাম দিন"); render(); return; }
      updateDoc(doc(db, "fish", d.id), { pricePerKg: n }).then(() => toast("দাম বদলেছে")).catch(() => toast("সেভ হয়নি"));
    } else if (d.act === "avail") {
      updateDoc(doc(db, "fish", d.id), { available: t.checked }).catch(() => toast("সেভ হয়নি"));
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
