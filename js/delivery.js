// Delivery partner page: sees only the deliveries assigned to them (name, address, items, map, call).
import {
  db, auth, signOut, collection, doc, onSnapshot, query, where, writeBatch, serverTimestamp
} from "./fb.js";
import * as U from "./util.js";
import { startGate } from "./gate.js";

const { esc, rs, gramsLabel, toast } = U;
const root = document.getElementById("app");

startGate({ root, role: "delivery", title: "ডেলিভারি লগ ইন", onReady: initDelivery });

function initDelivery(user, role) {
  const D = { items: [], busy: false };
  root.className = "app";
  root.innerHTML = `
    <div class="topbar"><img class="wm" src="images/wordmark.png" alt="Taajify">
      <div class="row"><span class="muted small">${esc(role.name || "")}</span><button class="btn sm ghost" id="logout">লগ আউট</button></div></div>
    <div id="list"></div>`;
  document.getElementById("logout").onclick = () => { if (confirm("লগ আউট করবেন?")) signOut(auth); };
  const $list = document.getElementById("list");

  const unsub = onSnapshot(query(collection(db, "deliveries"), where("partnerUid", "==", user.uid)), (snap) => {
    D.items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  }, (e) => { console.error(e); $list.innerHTML = '<div class="banner err">তালিকা লোড করা যায়নি</div>'; });

  const byTime = (a, b) => a.deliveryDate.localeCompare(b.deliveryDate) || a.deliverySlot.localeCompare(b.deliverySlot);

  function card(o) {
    const a = o.address || {};
    const done = o.status === "delivered";
    const cancelled = o.status === "cancelled";
    const active = !done && !cancelled;
    const collect = Number(o.collect) || 0;
    const phone = U.cleanPhone(o.phone);
    return `<div class="box" style="${cancelled ? "opacity:.55" : ""}">
      <div class="row between"><b>${esc(o.customerName)}</b>
        <span class="badge ${cancelled ? "cancelled" : done ? "delivered" : ""}">${U.STATUS[o.status] || o.status}</span></div>
      <div class="muted small">${U.dateLabel(o.deliveryDate)} · ${esc(o.deliverySlot)}</div>
      <div class="mt-s"><span class="pill">${esc(a.type || "")}</span> <b>${esc(a.room || "")}</b>, ${esc(a.area || "")}${a.landmark ? " (" + esc(a.landmark) + ")" : ""}</div>
      <div class="mt-s">${(o.items || []).map((i) =>
        `<div class="line"><span>${esc(i.nameBn)}</span><b>${gramsLabel(i.grams)}</b></div>`).join("")}</div>
      ${cancelled ? '<div class="banner err">কাস্টমার ক্যান্সেল করেছে</div>'
        : collect > 0 ? `<div class="banner">টাকা নিতে হবে: <b>${rs(collect)}</b></div>`
        : '<div class="banner ok">পেমেন্ট হয়ে গেছে, টাকা নেওয়ার দরকার নেই</div>'}
      <div class="row wrap mt-s">
        <a class="btn sm" target="_blank" rel="noopener" href="${esc(U.mapsRoute(a))}">📍 ম্যাপে খুলুন</a>
        <a class="btn sm ghost" href="tel:${phone}">📞 কল করুন</a>
      </div>
      ${active ? `<div class="row wrap mt-s">
        ${o.status !== "out_for_delivery" ? `<button class="btn sm light" data-act="go" data-id="${o.id}">🛵 বেরিয়েছি</button>` : ""}
        <button class="btn sm green" data-act="done" data-id="${o.id}">✓ পৌঁছে দিয়েছি</button></div>` : ""}
    </div>`;
  }

  function render() {
    const today = U.istDate(0);
    const yesterday = U.istDate(-1);
    const upcoming = D.items.filter((o) => o.status !== "delivered" && o.status !== "cancelled" && o.deliveryDate >= yesterday).sort(byTime);
    const finished = D.items.filter((o) => o.status === "delivered" && o.deliveryDate >= yesterday).sort(byTime).reverse();
    const cancelled = D.items.filter((o) => o.status === "cancelled" && o.deliveryDate >= today).sort(byTime);
    $list.innerHTML = `
      <h3 style="margin:10px 0 0">ডেলিভারি বাকি (${upcoming.length})</h3>
      ${upcoming.length ? upcoming.map(card).join("") : '<div class="box center">এখন কোনো ডেলিভারি নেই</div>'}
      ${cancelled.length ? `<h3 style="margin:16px 0 0">ক্যান্সেল</h3>${cancelled.map(card).join("")}` : ""}
      ${finished.length ? `<h3 style="margin:16px 0 0">পৌঁছে দেওয়া হয়েছে</h3>${finished.map(card).join("")}` : ""}`;
  }

  async function update(id, status) {
    const o = D.items.find((x) => x.id === id);
    if (!o || D.busy) return;
    if (status === "delivered" && Number(o.collect) > 0 && !confirm(`${rs(o.collect)} টাকা নিয়েছেন?`)) return;
    D.busy = true;
    try {
      const b = writeBatch(db);
      const patchD = { status };
      const patchO = { status };
      if (status === "delivered") {
        patchD.deliveredAt = serverTimestamp();
        patchO.deliveredAt = serverTimestamp();
        if (Number(o.collect) > 0) patchO.codCollected = true;
      }
      b.update(doc(db, "deliveries", id), patchD);
      b.update(doc(db, "orders", id), patchO);
      await b.commit();
      toast(status === "delivered" ? "ডেলিভারি সম্পন্ন" : "ঠিক আছে, বেরিয়ে পড়ুন");
    } catch (e) { console.error(e); toast("সেভ হয়নি, আবার চেষ্টা করুন"); }
    D.busy = false;
  }

  function onClick(e) {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    if (t.dataset.act === "go") update(t.dataset.id, "out_for_delivery");
    else if (t.dataset.act === "done") update(t.dataset.id, "delivered");
  }
  document.addEventListener("click", onClick);
  U.registerSW();
  render();

  return () => { unsub(); document.removeEventListener("click", onClick); };
}
