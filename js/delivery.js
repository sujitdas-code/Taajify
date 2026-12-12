// Delivery partner page: sees only the deliveries assigned to them (name, address, items, map, call).
import {
  db, auth, signOut, collection, doc, onSnapshot, query, where, writeBatch, serverTimestamp
} from "./fb.js";
import * as U from "./util.js";
import { startGate } from "./gate.js";

const { esc, rs, toast } = U;
const root = document.getElementById("app");

// Delivery page languages: Bengali (default) and English. Stored separately from the customer language.
const KEY = "taajify_dlang";
let lang = "bn";
try { if (["bn", "en"].includes(localStorage.getItem(KEY))) lang = localStorage.getItem(KEY); } catch (e) { /* storage unavailable */ }
const TX = {
  bn: {
    title: "ডেলিভারি লগ ইন", logout: "লগ আউট", confirmLogout: "লগ আউট করবেন?", loadFail: "তালিকা লোড করা যায়নি",
    cancelledByCustomer: "কাস্টমার ক্যান্সেল করেছে", collect: "টাকা নিতে হবে:", paid: "পেমেন্ট হয়ে গেছে, টাকা নেওয়ার দরকার নেই",
    verify: "অ্যাডমিনের যাচাই বাকি", tabCur: "আজকের অর্ডার", tabOther: "অন্য তারিখ", pickDate: "তারিখ বাছুন", openMap: "📍 ম্যাপ খুলুন", call: "📞 ফোন করুন", go: "🛵 বেরিয়ে পড়েছি", done: "✓ পৌঁছে দিয়েছি", remarks: "কাস্টমারের মন্তব্য:",
    pending: "ডেলিভারি বাকি", none: "এখন কোনো ডেলিভারি নেই", cancelled: "ক্যান্সেল", finished: "পৌঁছে দেওয়া হয়েছে",
    gotMoney: "{amount} টাকা নিয়েছেন?", doneToast: "ডেলিভারি সম্পন্ন", goToast: "ঠিক আছে, বেরিয়ে পড়ুন", saveFail: "সেভ হয়নি, আবার চেষ্টা করুন",
    kg: "কেজি", g: "গ্রাম",
    st: { placed: "অর্ডার নেওয়া হয়েছে", at_market: "বাজারে", out_for_delivery: "ডেলিভারির পথে", delivered: "পৌঁছে গেছে", cancelled: "ক্যান্সেল" },
    days: ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি"],
    months: ["জানু", "ফেব্রু", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"]
  },
  en: {
    title: "Delivery login", logout: "Log out", confirmLogout: "Log out?", loadFail: "Could not load the list",
    cancelledByCustomer: "Cancelled by the customer", collect: "Collect cash:", paid: "Already paid, no cash to collect",
    remarks: "Customer remarks:", verify: "Verification pending by admin", tabCur: "Current orders", tabOther: "Other date", pickDate: "Pick a date", openMap: "📍 Open map", call: "📞 Call", go: "🛵 On my way", done: "✓ Delivered",
    pending: "Pending deliveries", none: "No deliveries right now", cancelled: "Cancelled", finished: "Delivered",
    gotMoney: "Did you collect {amount}?", doneToast: "Delivery completed", goToast: "OK, you can leave now", saveFail: "Could not save, try again",
    kg: "kg", g: "g",
    st: { placed: "Order placed", at_market: "At the market", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" },
    days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  }
};
const T = () => TX[lang];
function gramsLabel(g) {
  return g >= 1000 ? String(+(g / 1000).toFixed(2)) + " " + T().kg : g + " " + T().g;
}
function dateLabel(ds) {
  const [y, m, d] = ds.split("-").map(Number);
  return `${T().days[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${d} ${T().months[m - 1]}`;
}
const langChips = () => `<div class="chips" style="justify-content:center;margin-top:10px">${[["bn", "বাংলা"], ["en", "English"]].map(([c, l]) =>
  `<button type="button" class="chip ${lang === c ? "on" : ""}" data-act="lang" data-v="${c}">${l}</button>`).join("")}</div>`;

startGate({ root, role: "delivery", title: T().title, onReady: initDelivery, lang: () => lang });

function initDelivery(user, role) {
  const D = { items: [], busy: false, tab: "cur", other: U.istDate(1) };
  root.className = "app";
  root.innerHTML = `
    <div class="topbar"><img class="wm" src="images/wordmark.png" alt="Taajify">
      <div class="row"><span class="muted small">${esc(role.name || "")}</span><button class="btn sm ghost" id="logout">${T().logout}</button></div></div>
    ${langChips()}
    <div class="chips mt-s" id="dtabs"></div>
    <div id="list"></div>`;
  document.getElementById("logout").onclick = () => { if (confirm(T().confirmLogout)) signOut(auth); };
  const $list = document.getElementById("list");

  const unsub = onSnapshot(query(collection(db, "deliveries"), where("partnerUid", "==", user.uid)), (snap) => {
    D.items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  }, (e) => { console.error(e); $list.innerHTML = `<div class="banner err">${T().loadFail}</div>`; });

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
        <span class="badge ${cancelled ? "cancelled" : done ? "delivered" : ""}">${T().st[o.status] || o.status}</span></div>
      <div class="muted small">${dateLabel(o.deliveryDate)} · ${esc(o.deliverySlot)}</div>
      <div class="mt-s"><span class="pill">${esc(a.type || "")}</span> <b>${esc(a.room || "")}</b>, ${esc(a.area || "")}${a.landmark ? " (" + esc(a.landmark) + ")" : ""}</div>
      <div class="mt-s">${(o.items || []).map((i) =>
        `<div class="line"><span>${esc(U.fishTitle(i))}</span><b>${gramsLabel(i.grams)}</b></div>`).join("")}</div>
      ${o.remarks ? `<div class="banner mt-s">📝 <b>${T().remarks}</b> ${esc(o.remarks)}</div>` : ""}
      ${cancelled ? `<div class="banner err">${T().cancelledByCustomer}</div>`
        : o.payState === "verify" ? `<div class="banner">⏳ ${T().verify}</div>`
        : collect > 0 ? `<div class="banner err">${T().collect} <b>${rs(collect)}</b></div>`
        : `<div class="banner ok">${T().paid}</div>`}
      <div class="row wrap mt-s">
        <a class="btn sm" target="_blank" rel="noopener" href="${esc(U.mapsRoute(a))}">${T().openMap}</a>
        <a class="btn sm ghost" href="tel:${phone}">${T().call}</a>
      </div>
      ${active ? `<div class="row wrap mt-s">
        ${o.status !== "out_for_delivery" ? `<button class="btn sm light" data-act="go" data-id="${o.id}">${T().go}</button>` : ""}
        <button class="btn sm green" data-act="done" data-id="${o.id}">${T().done}</button></div>` : ""}
    </div>`;
  }

  function render() {
    root.querySelector("#dtabs").innerHTML = [["cur", T().tabCur], ["other", T().tabOther]].map(([k, l]) =>
      `<button class="chip ${D.tab === k ? "on" : ""}" data-act="dtab" data-v="${k}">${l}</button>`).join("");
    if (D.tab === "other") {
      const list = D.items.filter((o) => o.deliveryDate === D.other).sort(byTime);
      $list.innerHTML = `<div class="box row wrap"><b>${T().pickDate}</b><input type="date" id="odate" value="${D.other}" style="width:auto"></div>
        ${list.length ? list.map(card).join("") : `<div class="box center">${T().none}</div>`}`;
      return;
    }
    const today = U.istDate(0);
    const yesterday = U.istDate(-1);
    const upcoming = D.items.filter((o) => o.status !== "delivered" && o.status !== "cancelled" && o.deliveryDate <= today && o.deliveryDate >= yesterday).sort(byTime);
    const finished = D.items.filter((o) => o.status === "delivered" && o.deliveryDate === today).sort(byTime).reverse();
    const cancelled = D.items.filter((o) => o.status === "cancelled" && o.deliveryDate === today).sort(byTime);
    $list.innerHTML = `
      <h3 style="margin:10px 0 0">${T().pending} (${upcoming.length})</h3>
      ${upcoming.length ? upcoming.map(card).join("") : `<div class="box center">${T().none}</div>`}
      ${cancelled.length ? `<h3 style="margin:16px 0 0">${T().cancelled}</h3>${cancelled.map(card).join("")}` : ""}
      ${finished.length ? `<h3 style="margin:16px 0 0">${T().finished}</h3>${finished.map(card).join("")}` : ""}`;
  }

  async function update(id, status) {
    const o = D.items.find((x) => x.id === id);
    if (!o || D.busy) return;
    if (status === "delivered" && Number(o.collect) > 0 && !confirm(T().gotMoney.replace("{amount}", rs(o.collect)))) return;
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
      toast(status === "delivered" ? T().doneToast : T().goToast);
    } catch (e) { console.error(e); toast(T().saveFail); }
    D.busy = false;
  }

  function onClick(e) {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    if (t.dataset.act === "lang") {
      lang = t.dataset.v;
      try { localStorage.setItem(KEY, lang); } catch (x) { /* storage unavailable */ }
      document.documentElement.lang = lang;
      root.querySelector(".topbar button#logout").textContent = T().logout;
      root.querySelector(".chips").outerHTML = langChips();
      render();
    } else if (t.dataset.act === "dtab") { D.tab = t.dataset.v; render(); }
    else if (t.dataset.act === "go") update(t.dataset.id, "out_for_delivery");
    else if (t.dataset.act === "done") update(t.dataset.id, "delivered");
  }
  document.addEventListener("click", onClick);
  const onChange = (e) => { if (e.target.id === "odate" && e.target.value) { D.other = e.target.value; render(); } };
  document.addEventListener("change", onChange);
  U.registerSW();
  render();

  return () => { unsub(); document.removeEventListener("click", onClick); document.removeEventListener("change", onChange); };
}
