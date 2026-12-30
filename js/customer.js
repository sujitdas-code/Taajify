// Customer app: login, browse + search, cart, checkout, order history, cancel, rating.
import {
  auth, db, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, verifyBeforeUpdateEmail,
  collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, onSnapshot, query, where, writeBatch, serverTimestamp
} from "./fb.js";
import * as U from "./util.js";
import { t, LANGS, getLang, setLang, gramsLabel, dateLabel, dayMonth, authErrorText } from "./i18n.js";

const { esc, rs, toast } = U;
const $app = document.getElementById("app");
const $nav = document.getElementById("navwrap");

const S = {
  user: null, profile: null,
  fishLoaded: false, productId: null, homeY: 0,
  fish: [], settings: { ...U.DEFAULT_SETTINGS }, orders: [],
  view: "home", authMode: "login", pendingSignup: null,
  search: "", cat: "all",
  cart: loadCart(),
  checkout: { date: null, slot: null, pay: null, utr: "", proof: "", customTime: "", remarks: "" },
  sheet: null, cancelFor: null, rv: {}, authDraft: {}, addrDraft: null, returnTo: "home", lastOrder: null, placing: false,
  unsubs: []
};

function loadCart() {
  try { return JSON.parse(localStorage.getItem("taajify_cart") || "[]"); } catch (e) { return []; }
}
function saveCart() {
  try { localStorage.setItem("taajify_cart", JSON.stringify(S.cart)); } catch (e) { /* storage unavailable */ }
}
const readAuth = () => ({ name: val("a-name"), phone: val("a-phone"), pw: val("a-pw"), email: val("a-email") });
const val = (id) => (document.getElementById(id)?.value ?? "");
const byOrder = (a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.nameBn).localeCompare(String(b.nameBn));
document.body.classList.add("cust");
try { S.deepP = new URLSearchParams(location.search).get("p"); } catch (e) { /* ignore */ }
const catOf = (f) => f.category || "fish";
const catSoon = (f) => S.settings.catStatus?.[catOf(f)] === "soon";
const catIcon = { fish: "🐟", chicken: "🍗", meat: "🐐", veg: "🥬" };

// ---------------------------------------------------------------- auth + data
// The shop data (products + settings) starts loading right away, in parallel with the sign-in check.
subscribeCatalog();
onAuthStateChanged(auth, async (user) => {
  S.unsubs.forEach((u) => u());
  S.unsubs = [];
  S.user = user;
  S.profile = null;
  S.intKnown = !user;
  if (!user) {
    // Guests can browse the shop; sign in is asked only for cart / wishlist / interest.
    S.view = S.wantLogin ? "login" : "home";
    S.interested = false;
    S.authDone = true;
    render();
    maybeReady();
    return;
  }
  S.wantLogin = false;
  await loadProfile(user);
  subscribeUser(user);
  S.authDone = true;
  go(S.profile.address ? "home" : "address");
  if (!S.profile.address) window.hideSplash?.();
  else maybeReady();
  // Signed in after the shop was already showing (guest -> sign in): do what maybeReady would have done.
  if (S.shown) { setTimeout(loadRatings, 400); if (S.pending) applyPending(); }
});

async function loadProfile(user) {
  const ref = doc(db, "users", user.uid);
  let snap = null;
  try { snap = await getDoc(ref); } catch (e) { console.error(e); }
  if (snap && snap.exists()) {
    S.profile = snap.data();
  } else {
    const p = S.pendingSignup || { name: "", phone: U.emailToPhone(user.email) };
    S.pendingSignup = null;
    S.profile = { name: p.name, phone: p.phone, ...(p.email ? { email: p.email } : {}) };
    try { await setDoc(ref, { ...S.profile, createdAt: serverTimestamp() }); } catch (e) { console.error(e); }
  }
  if (!S.profile.phone) S.profile.phone = U.emailToPhone(user.email);
}

// The splash stays until the products and the settings are both here, so the shop never shows a half-built page.
function maybeReady() {
  if (S.shown || !S.fishLoaded || !S.settingsLoaded || !S.authDone || !S.intKnown) return;
  S.shown = true;
  window.hideSplash?.();
  if (S.user) setTimeout(loadRatings, 400);
  if (S.user && S.pending) applyPending();
}
// After a guest signs in, do the thing they had tapped (cart / wishlist / interest).
function applyPending() {
  const p = S.pending; S.pending = null;
  if (!p) return;
  if (p.kind === "cart") { const f = S.fish.find((x) => x.id === p.id); if (f && f.available !== false && !catSoon(f)) { setQty(p.id, qMin(f)); toast(t("toast.added")); } }
  else if (p.kind === "wish") { if (!isWished(p.id)) toggleWish(p.id, null); }
  else if (p.kind === "interest") submitInterest();
}
function askSignIn(kind, id) {
  S.pending = { kind, id };
  snack(t("signin." + (kind === "cart" ? "cart" : kind === "wish" ? "wish" : "int")), t("signin"), "signin");
}
// "I'm interested" card: shown only while every category is Coming soon.
const allSoon = () => U.CAT_ORDER.every((c) => S.settings.catStatus?.[c] === "soon");
function interestHtml() {
  if (!allSoon() || !S.intKnown) return "";
  if (S.interested) return `<div class="intcard"><div class="intok">✓ ${t("int.thanks")}</div></div>`;
  return `<div class="intcard"><div class="intt">${t("int.title")}</div>
    <button class="btn green" data-act="interest">${t("int.btn")}</button></div>`;
}
async function submitInterest() {
  if (!S.user) { askSignIn("interest"); return; }
  const a = S.profile?.address || {};
  try {
    await setDoc(doc(db, "interested", S.user.uid), {
      uid: S.user.uid, name: S.profile?.name || "", phone: S.profile?.phone || "",
      area: [a.room, a.area].filter(Boolean).join(", ").slice(0, 280), lat: a.lat ?? null, lng: a.lng ?? null, createdAt: serverTimestamp()
    });
    S.interested = true; updateHome(); toast(t("int.thanks"));
  } catch (e) { console.error(e); toast(t("addr.saveFail")); }
}
function subscribeCatalog() {
  const onErr = (e) => console.error(e);
  onSnapshot(collection(db, "fish"), (snap) => {
    S.fish = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byOrder);
    S.pre = S.pre || {};
    S.fish.forEach((f) => U.fishThumbs(f).forEach((src) => { if (!S.pre[src]) { const im = new Image(); im.decoding = "async"; im.src = src; im.decode && im.decode().catch(() => {}); S.pre[src] = im; } }));
    S.fishLoaded = true;
    if (S.deepP && S.fish.some((x) => x.id === S.deepP)) { const p = S.deepP; S.deepP = null; openProduct(p); } else
    refresh();
    maybeReady();
  }, (e) => { console.error(e); S.fishLoaded = true; refresh(); maybeReady(); });
  onSnapshot(doc(db, "settings", "app"), (s) => {
    S.settings = { ...U.DEFAULT_SETTINGS, ...(s.exists() ? s.data() : {}) };
    const top = /^#[0-9a-fA-F]{6}$/.test(S.settings.themeTop || "") ? S.settings.themeTop : "";
    if (top) document.documentElement.style.setProperty("--bg-top", top);
    else document.documentElement.style.removeProperty("--bg-top");
    S.settingsLoaded = true;
    refresh();
    maybeReady();
  }, (e) => { onErr(e); S.settingsLoaded = true; maybeReady(); });
}
function subscribeUser(user) {
  const onErr = (e) => console.error(e);
  getDoc(doc(db, "interested", user.uid)).then((s) => { S.interested = s.exists(); }).catch(() => {})
    .then(() => { S.intKnown = true; if (S.view === "home") updateHome(); maybeReady(); });
  S.unsubs.push(onSnapshot(query(collection(db, "orders"), where("uid", "==", user.uid)), (snap) => {
    S.orders = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    refresh();
  }, onErr));
}

// ---------------------------------------------------------------- rendering
function go(view) {
  if (!S.user && !["home", "product", "login"].includes(view)) view = "login";
  S.view = view;
  render();
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- install button (web only, never inside the installed app)
const isStandalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let deferredInstall = null;
const INST_KEY = "taajify_install_hidden";
function instHidden() { try { const v = Number(localStorage.getItem(INST_KEY) || 0); return v && Date.now() - v < 7 * 864e5; } catch (e) { return false; } }
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; updateInstall(); });
window.addEventListener("appinstalled", () => { deferredInstall = null; updateInstall(); });
function updateInstall() {
  let w = document.getElementById("instw");
  const can = !isStandalone() && !instHidden() && (deferredInstall || isIOS());
  if (!can) { if (w) w.remove(); return; }
  if (!w) {
    w = document.createElement("div"); w.id = "instw"; w.className = "instw";
    w.innerHTML = `<button class="instbtn" data-act="install"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v11"/><path d="M7.5 9.5 12 14l4.5-4.5"/><path d="M4 16v3.5h16V16"/></svg><span class="instlbl"></span></button><button class="instx" data-act="install-x" aria-label="close">×</button>`;
    document.body.appendChild(w);
  }
  w.querySelector(".instlbl").textContent = t("inst.btn");
}
function iosGuide() {
  const o = document.createElement("div");
  o.id = "iosguide"; o.className = "overlay"; o.style.zIndex = 500;
  o.innerHTML = `<div class="sheet"><h3 style="margin:0">${t("inst.title")}</h3>
    <ol style="padding-left:20px;line-height:1.6"><li>${t("inst.s1")}</li><li>${t("inst.s2")}</li></ol>
    <button class="btn block green" data-act="ios-ok">${t("inst.ok")}</button></div><div class="iosarrow">⬇</div>`;
  document.body.appendChild(o);
}

function render() {
  const v = S.view;
  setTimeout(updateInstall, 1500);
  document.body.classList.toggle("prodview", v === "product");
  if (v === "login") $app.innerHTML = loginHtml();
  else if (v === "home") $app.innerHTML = homeHtml();
  else if (v === "wish") $app.innerHTML = wishHtml();
  else if (v === "cart") $app.innerHTML = cartHtml();
  else if (v === "orders") $app.innerHTML = ordersHtml();
  else if (v === "profile") $app.innerHTML = profileHtml();
  else if (v === "address") $app.innerHTML = addressHtml();
  else if (v === "done") $app.innerHTML = doneHtml();
  else if (v === "product") $app.innerHTML = productHtml();
  if (v === "home") updateHome();
  renderNav();
}

// Called when Firestore data changes: avoid clobbering what the user is typing.
function refresh() {
  if (S.view === "home") { updateHome(); renderNav(); return; }
  if (!["cart", "orders", "product", "wish"].includes(S.view)) { renderNav(); return; }
  const a = document.activeElement;
  if (a && ["INPUT", "TEXTAREA"].includes(a.tagName) && $app.contains(a)) return;
  render();
}

function renderNav() {
  const hide = S.view === "login" || (S.user && S.view === "address" && !S.profile?.address);
  if (hide) { $nav.innerHTML = ""; return; }
  const n = S.cart.length;
  const items = [["home", "🏠", t("nav.home")], ["wish", "♡", t("nav.wish")], ["cart", "🛒", t("nav.cart")], ["orders", "📦", t("nav.orders")], ["profile", "👤", t("nav.profile")]];
  $nav.innerHTML = `<div class="nav"><div class="in">${items.map(([v, i, l]) =>
    `<button data-act="nav" data-v="${v}" class="${(S.view === "product" ? "home" : S.view) === v ? "on" : ""}"><b>${i}</b>${l}${v === "cart" && n ? `<span class="cnt">${n}</span>` : ""}</button>`
  ).join("")}</div></div>`;
}

// ---- login
function langChips() {
  return `<div class="chips" style="justify-content:center">${LANGS.map(([c, l]) =>
    `<button type="button" class="chip ${getLang() === c ? "on" : ""}" data-act="lang" data-v="${c}">${l}</button>`).join("")}</div>`;
}

function forgotHtml() {
  const d = S.authDraft || {};
  return `<div class="login">
    <button type="button" class="btn sm ghost" data-act="forgot-back" style="align-self:flex-start">${t("forgot.back")}</button>
    <img class="logo" src="images/logo.png" alt="Taajify">
    <h3 style="margin:6px 0 0">${t("forgot.title")}</h3>
    <div class="muted small">${t("forgot.hint")}</div>
    <form id="forgot-form">
      <label class="f">${t("login.email")}</label>
      <input id="a-email" type="email" autocomplete="email" placeholder="${t("login.emailHint")}" value="${esc(d.email || "")}" required>
      <div id="auth-msg"></div>
      <button class="btn block mt" type="submit">${t("forgot.send")}</button>
    </form></div>`;
}
function loginHtml() {
  if (S.authMode === "forgot") return forgotHtml();
  const su = S.authMode === "signup";
  const d = S.authDraft;
  return `<div class="login">
    ${S.user ? "" : `<button type="button" class="btn sm ghost" data-act="guest-back" style="align-self:flex-start">${t("browse")}</button>`}
    <img class="logo" src="images/logo.png" alt="Taajify">
    <div class="muted">${t("tagline")}</div>
    <div class="mt-s">${langChips()}</div>
    <div class="tabs2">
      <button data-act="authmode" data-v="login" class="${su ? "" : "on"}">${t("login.login")}</button>
      <button data-act="authmode" data-v="signup" class="${su ? "on" : ""}">${t("login.signup")}</button>
    </div>
    <form id="auth-form">
      ${su ? `<label class="f">${t("login.name")}</label><input id="a-name" type="text" autocomplete="name" value="${esc(d.name || "")}" required>` : ""}
      <label class="f">${t("login.phone")}</label>
      <input id="a-phone" type="tel" inputmode="numeric" maxlength="14" autocomplete="tel" placeholder="${t("login.phoneHint")}" value="${esc(d.phone || "")}" required>
      ${su ? `<label class="f">${t("login.email")}</label><input id="a-email" type="email" autocomplete="email" placeholder="${t("login.emailHint")}" value="${esc(d.email || "")}" required>` : ""}
      <label class="f">${t("login.pw")}</label>
      <div class="pwwrap">
        <input id="a-pw" type="password" minlength="6" autocomplete="${su ? "new-password" : "current-password"}" placeholder="${su ? t("login.pwNew") : t("login.pw")}" value="${esc(d.pw || "")}" required>
        <button type="button" class="eye" data-act="pwtoggle" aria-label="${t("login.showPw")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/><line class="slash" x1="3" y1="3" x2="21" y2="21"/></svg>
        </button>
      </div>
      <div id="auth-msg"></div>
      <button class="btn block mt" type="submit">${su ? t("login.create") : t("login.login")}</button>
      ${su ? "" : `<button type="button" class="btn sm ghost block mt-s" data-act="forgot">${t("login.forgot")}</button>`}
    </form>
  </div>`;
}

function setAuthMsg(m) {
  const el = document.getElementById("auth-msg");
  if (el) el.innerHTML = m ? `<div class="banner err">${esc(m)}</div>` : "";
}

async function doAuth() {
  const su = S.authMode === "signup";
  const phone = U.cleanPhone(val("a-phone"));
  const pw = val("a-pw");
  if (!U.validPhone(phone)) return setAuthMsg(t("err.phone"));
  if (pw.length < 6) return setAuthMsg(t("err.pw"));
  const btn = document.querySelector("#auth-form button[type=submit]");
  btn.disabled = true;
  setAuthMsg("");
  try {
    if (su) {
      const name = val("a-name").trim();
      const email = val("a-email").trim().toLowerCase();
      if (!name) { btn.disabled = false; return setAuthMsg(t("err.name")); }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { btn.disabled = false; return setAuthMsg(t("err.email2")); }
      // A phone number can have one account only.
      const taken = await getDoc(doc(db, "phoneIndex", phone)).then((s) => s.exists()).catch(() => false);
      if (taken) { btn.disabled = false; return setAuthMsg(authErrorText({ code: "auth/email-already-in-use" })); }
      S.pendingSignup = { name, phone, email };
      await createUserWithEmailAndPassword(auth, email, pw);
      // The phone number points to the email, so the customer can keep logging in with the phone number.
      setDoc(doc(db, "phoneIndex", phone), { uid: auth.currentUser.uid, email, phone }).catch((e) => console.error(e));
    } else {
      // Phone login: use the email linked to this number if there is one, else the old phone-based login.
      const linked = await getDoc(doc(db, "phoneIndex", phone)).then((s) => (s.exists() ? s.data().email : null)).catch(() => null);
      const tries = [...new Set([linked, U.phoneToEmail(phone)].filter(Boolean))];
      let lastErr = null;
      for (const em of tries) {
        try { await signInWithEmailAndPassword(auth, em, pw); lastErr = null; break; } catch (e) { lastErr = e; if (!/invalid-credential|user-not-found|wrong-password|invalid-login/.test(e.code || "")) break; }
      }
      if (lastErr) throw lastErr;
    }
  } catch (e) {
    S.pendingSignup = null;
    btn.disabled = false;
    setAuthMsg(authErrorText(e));
  }
}

async function doForgot() {
  const email = val("a-email").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setAuthMsg(t("err.email2"));
  const btn = document.querySelector("#forgot-form button[type=submit]");
  btn.disabled = true;
  try { await sendPasswordResetEmail(auth, email); } catch (e) { console.error(e); if (e.code === "auth/network-request-failed") { btn.disabled = false; return setAuthMsg(authErrorText(e)); } }
  btn.disabled = false;
  document.getElementById("auth-msg").innerHTML = `<div class="banner">${esc(t("forgot.sent"))}</div>`;
}
// Customers who signed up with only a phone number can add an email so "Forgot password" works for them.
async function addProfileEmail() {
  const email = val("pe-email").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast(t("err.email2"));
  try {
    await verifyBeforeUpdateEmail(auth.currentUser, email);
    const phone = S.profile?.phone || "";
    await setDoc(doc(db, "phoneIndex", phone), { uid: S.user.uid, email, phone });
    await setDoc(doc(db, "users", S.user.uid), { pendingEmail: email }, { merge: true });
    S.profile = { ...S.profile, pendingEmail: email };
    toast(t("pe.sent")); render();
  } catch (e) {
    console.error(e);
    toast(e.code === "auth/requires-recent-login" ? t("pe.relogin") : authErrorText(e));
  }
}

// ---- home
function homeHtml() {
  const first = (S.profile?.name || "").split(" ")[0];
  return `<div class="topbar"><img class="wm" src="images/wordmark.png" alt="Taajify">
      ${S.user ? `<div class="hi">${t("hello")}${first ? `,<br><b>${esc(first)}</b>` : ""}</div>` : `<button class="btn sm green signinbtn" data-act="signin">${t("signin")}</button>`}</div>
    <div id="notices">${noticesHtml()}</div>
    <div id="hbanner">${bannerHtml()}</div>
    <div id="intcard">${interestHtml()}</div>
    <div class="searchwrap">
      <input id="q" type="search" placeholder="${t("search.ph")}" autocomplete="off" value="${esc(S.search)}">
      <div id="suggest" class="suggest hidden"></div>
    </div>
    <div class="catlabel">${t("cat.label")}</div>
    <div id="cats" class="cattabs"></div>
    <div class="gpanel"><div id="grid" class="grid"></div></div>`;
}

function bannerHtml() {
  const imgs = (S.settings.banners || []).filter(Boolean).slice(0, 3);
  if (!imgs.length) return "";
  return `<div class="hb"><div class="hbs" id="hbs">${imgs.map((x) => `<img src="${esc(x)}" alt="">`).join("")}</div>
    ${imgs.length > 1 ? `<div class="hbd" id="hbd">${imgs.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>` : ""}</div>`;
}
// Slide the home banner every 3 seconds; keep the dots in sync when the customer swipes.
// While a finger is on the banner it stays put; 3 seconds after release it starts sliding again.
let bannerHold = false, bannerLast = Date.now();
const inBanner = (e) => !!(e.target && e.target.closest && e.target.closest("#hbs"));
// Touch events only: pointercancel fires as soon as the browser starts a swipe, which used to release the hold too early.
["touchstart", "mousedown"].forEach((ev) => document.addEventListener(ev, (e) => { if (inBanner(e)) { bannerHold = true; bannerLast = Date.now(); } }, { capture: true, passive: true }));
const bannerRelease = (e) => { if (bannerHold && !(e.touches && e.touches.length)) { bannerHold = false; bannerLast = Date.now(); } };
["touchend", "touchcancel", "mouseup"].forEach((ev) => document.addEventListener(ev, bannerRelease, { capture: true, passive: true }));
document.addEventListener("contextmenu", (e) => { if (inBanner(e)) e.preventDefault(); }, true);
setInterval(() => { if (bannerHold && Date.now() - bannerLast > 60000) bannerHold = false; }, 5000);
setInterval(() => {
  const el = document.getElementById("hbs");
  if (!el || el.children.length < 2 || document.hidden || bannerHold || Date.now() - bannerLast < 3000) return;
  bannerLast = Date.now();
  const w = el.clientWidth || 1;
  const i = (Math.round(el.scrollLeft / w) + 1) % el.children.length;
  el.scrollTo({ left: i * w, behavior: "smooth" });
}, 500);
document.addEventListener("scroll", (e) => {
  const el = e.target;
  if (el && el.id === "pslider") {
    const i = Math.round(el.scrollLeft / (el.clientWidth || 1));
    document.querySelectorAll("#pdots i").forEach((d, n) => d.classList.toggle("on", n === i));
    return;
  }
  if (!el || el.id !== "hbs") return;
  const i = Math.round(el.scrollLeft / (el.clientWidth || 1));
  document.querySelectorAll("#hbd i").forEach((d, n) => d.classList.toggle("on", n === i));
}, true);

function noticesHtml() {
  return (S.settings.bookingOpen === false ? `<div class="banner err">${t("closed")}</div>` : "") + closedBanner();
}

function closedBanner() {
  const today = U.istDate(0);
  const ds = [...new Set(S.settings.closedDates || [])].filter((d) => d >= today).sort();
  if (!ds.length) return "";
  const groups = [];
  ds.forEach((d) => { const g = groups[groups.length - 1]; if (g && U.addDays(g[1], 1) === d) g[1] = d; else groups.push([d, d]); });
  const parts = groups.map(([a, b]) => (a === b ? t("closed.on", { d: dayMonth(a) }) : t("closed.range", { a: dayMonth(a), b: dayMonth(b) })));
  return `<div class="banner">${t("closed.notice", { dates: parts.join(", ") })}</div>`;
}

function updateHome() {
  const nEl = document.getElementById("notices");
  if (nEl) nEl.innerHTML = noticesHtml();
  const iEl = document.getElementById("intcard");
  if (iEl) iEl.innerHTML = interestHtml();
  const bEl = document.getElementById("hbanner");
  if (bEl) {
    const nh = bannerHtml();
    // Only swap when the photos changed, so the slider does not jump back to the first photo on every update.
    if (bEl.dataset.sig !== (S.settings.banners || []).join("|").length + ":" + nh.length) {
      bEl.innerHTML = nh;
      bEl.dataset.sig = (S.settings.banners || []).join("|").length + ":" + nh.length;
    }
  }
  renderCats();
  drawGrid();
}

// Category tabs: every tab is a curved trapezoid with flared feet; the selected one (raised, light blue, thin blue outline) slides to the tapped category.
const CH = 56, CEX = 16;
function tabPath(bx, bw, top, close) {
  const F = 20, R = 20, dx = 10, B = CH;
  const x0 = bx - CEX, x1 = bx + bw + CEX;
  const p1x = x0 + F, p1y = B - 12, p2x = p1x + dx, p2y = top + R;
  const dy = p1y - p2y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
  const p3x = p2x + dx * R / dy + R;
  const q1x = x1 - F, q2x = q1x - dx, q3x = q2x - dx * R / dy - R;
  const k = R * 0.75;
  let d = `M${x0} ${B} C${x0 + F * 0.6} ${B} ${p1x - ux * 8} ${p1y + uy * 8} ${p1x} ${p1y} L${p2x} ${p2y}`
    + ` C${p2x + ux * k} ${p2y - uy * k} ${p3x - k} ${top} ${p3x} ${top} L${q3x} ${top}`
    + ` C${q3x + k} ${top} ${q2x - ux * k} ${p2y - uy * k} ${q2x} ${p2y} L${q1x} ${p1y}`
    + ` C${q1x + ux * 8} ${p1y + uy * 8} ${x1 - F * 0.6} ${B} ${x1} ${B}`;
  return close ? d + " Z" : d;
}
function paintCatSel(row, cur) {
  const f = row.querySelector("#catselfill"), l = row.querySelector("#catselline");
  if (f) f.setAttribute("d", tabPath(cur.x, cur.w, 0, true));
  if (l) l.setAttribute("d", tabPath(cur.x, cur.w, 0, false));
}
function placeCatInd(animate) {
  const row = document.getElementById("cats");
  const svg = row && row.querySelector(".catsvg");
  const on = row && row.querySelector("button.on");
  if (!svg || !on) return;
  const btns = [...row.querySelectorAll("button")];
  svg.style.width = row.scrollWidth + "px";
  row.querySelector("#catinact").innerHTML = btns.map((b) => {
    const bx = b.offsetLeft, bw = b.offsetWidth;
    return `<path d="${tabPath(bx, bw, 8, true)}" fill="${row._ina || "#cfe5f5"}" stroke="none"/><path d="${tabPath(bx, bw, 8, false)}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1"/>`;
  }).join("");
  const target = { x: on.offsetLeft, w: on.offsetWidth };
  cancelAnimationFrame(row._raf || 0);
  if (!animate || !row._cur) { row._cur = target; paintCatSel(row, target); }
  else {
    const from = { ...row._cur }, t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 320), e = 1 - Math.pow(1 - k, 3);
      row._cur = { x: from.x + (target.x - from.x) * e, w: from.w + (target.w - from.w) * e };
      paintCatSel(row, row._cur);
      if (k < 1) row._raf = requestAnimationFrame(step);
    };
    row._raf = requestAnimationFrame(step);
  }
  const l = on.offsetLeft - 30, r = on.offsetLeft + on.offsetWidth + 30;
  if (l < row.scrollLeft) row.scrollTo({ left: l, behavior: animate ? "smooth" : "auto" });
  else if (r > row.scrollLeft + row.clientWidth) row.scrollTo({ left: r - row.clientWidth, behavior: animate ? "smooth" : "auto" });
}
const CAT_EMOJI = { all: "🛒", fish: "🐟", chicken: "🍗", meat: "🥩", veg: "🥦" };
function renderCats() {
  const row = document.getElementById("cats");
  if (!row) return;
  const photos = S.settings.catPhotos || {};
  const fill = /^#[0-9a-f]{6}$/i.test(S.settings.catFill || "") ? S.settings.catFill : "#e9f4fc";
  const line = /^#[0-9a-f]{6}$/i.test(S.settings.catLine || "") ? S.settings.catLine : "#86bde6";
  const bg = /^#[0-9a-f]{6}$/i.test(S.settings.catBg || "") ? S.settings.catBg : "#e9f4fc";
  const mix = (h, o, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - k) + parseInt(o.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
  const light = mix(fill, "#ffffff", 0.85);
  const dk = (h, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, "0")).join("");
  row._ina = S.settings.catFill ? dk(fill, 0.1) : "#cfe5f5";
  const gp = document.querySelector(".gpanel");
  if (gp) gp.style.background = `linear-gradient(180deg, ${light}, ${bg})`;
  const items = [["all", t("all")], ...U.CAT_ORDER.map((c) => [c, t("cat." + c)])];
  const key = items.map((x) => x[1]).join("|") + "|" + items.map((x) => (photos[x[0]] || "").length).join(",") + fill + line + bg;
  let fresh = false;
  if (row.dataset.key !== key) {
    row._cur = null;
    row.innerHTML = `<svg class="catsvg" height="${CH}"><g id="catinact"></g>
      <defs><linearGradient id="cgSel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fill}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs><path id="catselfill" fill="url(#cgSel)" stroke="none"/><path id="catselline" fill="none" stroke="${line}" stroke-width="1.5"/></svg>`
      + items.map(([c, l]) => `<button data-act="cat" data-v="${c}"><span class="ci">${photos[c] ? `<img src="${esc(photos[c])}" alt="">` : CAT_EMOJI[c] || "•"}</span><span class="cl">${esc(l)}</span></button>`).join("");
    row.dataset.key = key;
    fresh = true;
  }
  row.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.cat));
  placeCatInd(!fresh);
}
window.addEventListener("resize", () => placeCatInd(false));

function drawGrid() {
  const el = document.getElementById("grid");
  if (!el) return;
  const list = S.fish.filter((f) => (S.cat === "all" || catOf(f) === S.cat) && U.matchesFish(f, S.search));
  if (!S.fishLoaded) { el.innerHTML = ""; return; }
  if (!S.fish.length) { el.innerHTML = `<div class="center" style="grid-column:1/-1">${t("none")}</div>`; return; }
  if (!list.length) { el.innerHTML = `<div class="center" style="grid-column:1/-1">${t("nomatch")}</div>`; return; }
  el.innerHTML = list.map(cardHtml).join("");
}

function imgsHtml(f) {
  const imgs = U.fishThumbs(f);
  if (!imgs.length) return catIcon[catOf(f)] || "🐟";
  if (imgs.length === 1) return `<img decoding="sync" src="${esc(imgs[0])}" alt="">`;
  return `<div class="slider">${imgs.map((x) => `<img decoding="sync" src="${esc(x)}" alt="">`).join("")}</div>`;
}

const qMin = (f) => U.qtyOptions(f)[0];
const qStep = (f) => (qMin(f) >= 1000 ? 500 : 250);
function cardHtml(f) {
  const inCart = S.cart.find((c) => c.fishId === f.id);
  const out = f.available === false;
  const soon = catSoon(f);
  const unavailable = out || soon;
  const opts = U.qtyOptions(f).slice(0, 3);
  const cur = inCart ? inCart.grams : (S.qsel || {})[f.id] || opts[0];
  const all = [...new Set([...opts, cur])].sort((a, b) => a - b);
  const fab = unavailable ? `<div class="fabpill">${t(soon ? "soon" : "out")}</div>` : inCart
    ? `<div class="fab open ${S.popId === f.id ? "pop" : ""}"><button data-act="fab-minus" data-id="${f.id}" aria-label="-">−</button><span>${gramsLabel(inCart.grams)}</span><button data-act="fab-plus" data-id="${f.id}" aria-label="+">+</button></div>`
    : `<button class="fab" data-act="fab-add" data-id="${f.id}" aria-label="${t("add")}">+</button>`;
  const pill = unavailable ? `<label class="qpill dis"><select disabled><option>${gramsLabel(opts[0])}</option></select><i>▾</i></label>`
    : `<label class="qpill"><select class="qsel" data-act="qsel" data-id="${f.id}">${all.map((g) => `<option value="${g}" ${g === cur ? "selected" : ""}>${gramsLabel(g)}</option>`).join("")}<option value="custom">${t("qty.custom")}…</option></select><i>▾</i></label>`;
  const wished = isWished(f.id);
  return `<div class="card ${unavailable ? "dim" : ""}">
    <div class="imgwrap"><div class="imgol"><div class="imgbox ${unavailable ? "notchp" : inCart ? "" : "notch"}" data-act="open" data-id="${f.id}">${imgsHtml(f)}</div></div>
      <button class="heart ${wished ? "on" : ""}" data-act="wish" data-id="${f.id}" aria-label="${t("nav.wish")}">${wished ? "♥" : "♡"}</button>${fab}</div>
    ${pill}
    <div class="body">
      <div class="pr">${rs(f.pricePerKg)}<small>${t("perKg")}</small></div>
      <div class="nm" data-act="open" data-id="${f.id}">${esc(f.nameBn)}${f.nameEn ? ` <span>(${esc(f.nameEn)})</span>` : ""}</div>
      ${f.sizeNote ? `<div class="note">${esc(f.sizeNote)}</div>` : ""}
      ${ratingLine(f.id)}
    </div></div>`;
}

// ---------------------------------------------------------------- wishlist (stored on the customer's own user document)
const isWished = (id) => (S.profile?.wishlist || []).includes(id);
function wishHtml() {
  const list = (S.profile?.wishlist || []).map((id) => S.fish.find((f) => f.id === id)).filter(Boolean);
  return `<div class="topbar"><h2 style="margin:0">${t("wish.title")}</h2></div>
    ${list.length ? `<div class="grid">${list.map(cardHtml).join("")}</div>` : `<div class="box center muted">${t("wish.empty")}</div>`}`;
}
let snackTimer = null;
function snack(msg, actLabel, actName) {
  let el = document.getElementById("snack");
  if (!el) { el = document.createElement("div"); el.id = "snack"; el.className = "snack"; document.body.appendChild(el); }
  el.innerHTML = `<span>${msg}</span><button data-act="${actName}">${actLabel}</button>`;
  el.classList.add("show");
  clearTimeout(snackTimer);
  snackTimer = setTimeout(() => el.classList.remove("show"), 3000);
}
async function toggleWish(id, fromEl) {
  if (!S.user) { askSignIn("wish", id); return; }
  const cur = S.profile?.wishlist || [];
  const adding = !cur.includes(id);
  const next = adding ? [...cur, id].slice(-200) : cur.filter((x) => x !== id);
  S.profile = { ...S.profile, wishlist: next };
  if (adding) { flyTo(fromEl, '#navwrap [data-v="wish"]', "♥"); snack(t("wish.added"), t("wish.view"), "wish-view"); }
  if (S.view === "home") drawGrid(); else render();
  try { await updateDoc(doc(db, "users", S.user.uid), { wishlist: next }); } catch (e) { console.error(e); }
}

async function shareProduct(id) {
  const f = S.fish.find((x) => x.id === id);
  if (!f) return;
  const url = location.origin + location.pathname.replace(/[^/]*$/, "") + "?p=" + encodeURIComponent(id);
  const text = `${U.fishTitle(f)} - ${rs(f.pricePerKg)}${t("perKg")} | Taajify`;
  try {
    if (navigator.share) await navigator.share({ title: "Taajify", text, url });
    else { await navigator.clipboard.writeText(text + "\n" + url); toast(t("share.copied")); }
  } catch (e) { /* cancelled */ }
}

// Fly a small copy of the product photo into the cart tab.
function flyToCart(fromEl) { flyTo(fromEl, '#navwrap [data-v="cart"]', "🐟", true); }
function flyTo(fromEl, selector, glyph, withPhoto) {
  try {
    const target = document.querySelector(selector);
    const card = fromEl && fromEl.closest(".card, .pimg, .box");
    const img = withPhoto && card && card.querySelector("img");
    if (!target || !fromEl) return;
    const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    const el = document.createElement(img ? "img" : "div");
    if (img) el.src = img.src; else { el.textContent = glyph; el.style.color = "#e0245e"; }
    el.className = "flyer";
    el.style.cssText = `left:${a.left + a.width / 2 - 22}px;top:${a.top + a.height / 2 - 22}px`;
    document.body.appendChild(el);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const an = el.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(.2)`, opacity: .4 }], { duration: 650, easing: "cubic-bezier(.5,0,.8,.4)" });
    an.onfinish = () => { el.remove(); target.classList.add("bump"); setTimeout(() => target.classList.remove("bump"), 400); };
  } catch (e) { /* animation is optional */ }
}
function setQty(fishId, grams, fromEl) {
  const f = S.fish.find((x) => x.id === fishId);
  if (!f) return;
  const min = qMin(f);
  const cur = S.cart.find((c) => c.fishId === fishId);
  if (grams < min) {
    S.cart = S.cart.filter((c) => c.fishId !== fishId);
  } else if (cur) cur.grams = grams;
  else { S.cart.push({ fishId, grams }); if (fromEl) flyToCart(fromEl); S.popId = fishId; }
  saveCart(); renderNav();
  if (S.view === "home") drawGrid(); else render();
}

function drawSuggest() {
  const el = document.getElementById("suggest");
  if (!el) return;
  const matches = U.norm(S.search) ? S.fish.filter((f) => U.matchesFish(f, S.search)).slice(0, 6) : [];
  if (!matches.length) { el.classList.add("hidden"); el.innerHTML = ""; return; }
  el.innerHTML = matches.map((f) =>
    `<button type="button" data-act="pick" data-id="${f.id}">${esc(f.nameBn)}<small>${esc(f.nameEn || "")}</small></button>`).join("");
  el.classList.remove("hidden");
}

// ---- product page
function loadRatings() {
  getDocs(collection(db, "reviews")).then((snap) => {
    const m = {};
    snap.docs.forEach((d) => {
      const x = d.data();
      (x.fishIds || []).forEach((id) => { const e = m[id] || (m[id] = { sum: 0, n: 0 }); e.sum += Number(x.rating) || 0; e.n++; });
    });
    S.ratings = m;
    if (S.view === "home") drawGrid(); else if (S.view === "product") render();
  }).catch((e) => console.error(e));
}
function ratingLine(id) {
  const e = (S.ratings || {})[id];
  if (!e || !e.n) return "";
  return `<div class="rating"><b>★ ${(e.sum / e.n).toFixed(1)}</b> <span>(${e.n})</span></div>`;
}
function reviewsHtml(id) {
  const e = (S.ratings || {})[id];
  if (!e || !e.n) return "";
  return `<div class="box row between"><b>${t("rev.avg")}</b><span><b>★ ${(e.sum / e.n).toFixed(1)}</b> <span class="muted small">(${e.n})</span></span></div>`;
}
function openProduct(id) {
  if (S.view !== "product") { S.homeY = window.scrollY; history.pushState({ p: 1 }, ""); }
  S.productId = id;
  go("product");
}
function closeProduct() {
  if (history.state && history.state.p) history.back();
  else { S.view = "home"; render(); window.scrollTo(0, S.homeY); }
}
window.addEventListener("popstate", () => {
  if (S.view === "product") { S.view = "home"; render(); window.scrollTo(0, S.homeY); }
});

// Big photos are stored apart (fishFull) and fetched only when a product page opens.
function loadFull(f) {
  S.full = S.full || {}; S.fullReq = S.fullReq || {};
  if (!f.thumbs || !f.thumbs.length || S.full[f.id] || S.fullReq[f.id]) return;
  S.fullReq[f.id] = 1;
  getDoc(doc(db, "fishFull", f.id)).then((d) => {
    const im = d.exists() && Array.isArray(d.data().images) && d.data().images.length ? d.data().images : null;
    if (!im) return;
    // Decode the big photos first so the swap from the small copy is instant, with no blur flash.
    return Promise.all(im.map((src) => { const x = new Image(); x.src = src; return x.decode ? x.decode().catch(() => {}) : 0; })).then(() => {
      S.full[f.id] = im;
      if (S.view === "product" && S.productId === f.id) render();
    });
  }).catch(() => { delete S.fullReq[f.id]; });
}
// Start fetching the big photos the moment a finger touches a product, before the page even opens.
document.addEventListener("pointerdown", (e) => {
  const c = e.target.closest && e.target.closest('[data-act="open"]');
  const f = c && S.fish && S.fish.find((x) => x.id === c.dataset.id);
  if (f) loadFull(f);
}, { passive: true });
function productHtml() {
  const back = `<button class="btn sm ghost" data-act="back">${t("prod.back")}</button>`;
  if (!S.fishLoaded) return `<div class="topbar">${back}</div><div class="center">${t("loading")}</div>`;
  const f = S.fish.find((x) => x.id === S.productId);
  if (!f) return `<div class="topbar">${back}</div><div class="center">${t("nomatch")}</div>`;
  loadFull(f);
  const imgs = (S.full && S.full[f.id]) || U.fishThumbs(f);
  const inCart = S.cart.find((c) => c.fishId === f.id);
  const out = f.available === false;
  const similar = [...S.fish.filter((x) => x.id !== f.id && catOf(x) === catOf(f)), ...S.fish.filter((x) => x.id !== f.id && catOf(x) !== catOf(f))]
    .filter((x) => x.available !== false).slice(0, 8);
  const opts = U.qtyOptions(f);
  S.pq = S.pq || {};
  const cur = S.pq[f.id] ?? (inCart ? inCart.grams : opts[0]);
  const chipsG = [...new Set([...opts, cur])].sort((a, b) => a - b);
  return `<div class="pimg">
      <button class="pbtn l" data-act="back" aria-label="${t("prod.back")}">←</button>
      <button class="pbtn r" data-act="share" data-id="${f.id}" aria-label="${t("share")}">⤴</button>
      ${imgs.length
      ? `<div class="slider" id="pslider">${imgs.map((x) => `<img src="${esc(x)}" alt="" draggable="false">`).join("")}</div>${imgs.length > 1 ? `<div class="pdots" id="pdots">${imgs.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>` : ""}`
      : `<div class="ph">${catIcon[catOf(f)] || "🐟"}</div>`}</div>
    <div class="box">
      <div style="font-size:20px;font-weight:700">${esc(f.nameBn)}${f.nameEn ? ` <span class="muted" style="font-weight:400">(${esc(f.nameEn)})</span>` : ""}</div>
      <div class="muted small mt-s">${esc(t("cat." + catOf(f)))}${f.sizeNote ? " · " + esc(f.sizeNote) : ""}</div>
      <div class="mt-s" style="color:var(--teal);font-size:24px;font-weight:700">${rs(f.pricePerKg)}<small class="muted" style="font-size:13px;font-weight:400">${t("perKg")}</small></div>
      ${ratingLine(f.id)}
      ${catSoon(f) ? `<button class="btn block mt soon" disabled>${t("soon")}</button>`
        : out ? `<button class="btn block mt" disabled>${t("out")}</button>`
        : `<div class="chips mt-s" id="pchips">${chipsG.map((g) => `<button class="chip ${cur === g ? "on" : ""}" data-act="pqty" data-g="${g}">${gramsLabel(g)}</button>`).join("")}</div>
          <label class="f">${t("qty.customKg", { min: gramsLabel(opts[0]) })}</label>
          <input id="pcustom" type="number" inputmode="decimal" min="0" step="0.05" placeholder="kg">
          <div class="row between mt-s"><span class="muted">${t("sheet.price")}</span><span class="big" id="ppr" style="font-size:22px;font-weight:700;color:var(--teal)">${rs(U.lineAmount(f.pricePerKg, cur))}</span></div>
          <button class="btn block mt ${inCart ? "green" : ""}" data-act="padd" data-id="${f.id}">${inCart ? "✓ " + gramsLabel(inCart.grams) + " · " + t("sheet.update") : t("add")}</button>`}
    </div>
    ${reviewsHtml(f.id)}
    ${similar.length ? `<h3 style="margin:18px 0 0">${t("prod.similar")}</h3><div class="grid">${similar.map(cardHtml).join("")}</div>` : ""}`;
}

// ---- quantity sheet
function openSheet(fishId) {
  const f = S.fish.find((x) => x.id === fishId);
  if (!f || f.available === false || catSoon(f)) return;
  const cur = S.cart.find((c) => c.fishId === fishId);
  const opts = U.qtyOptions(f);
  S.sheet = { fishId, grams: cur ? cur.grams : opts.includes(500) ? 500 : opts[0], editing: !!cur };
  drawSheet();
}

function drawSheet() {
  let ov = document.getElementById("sheet");
  if (!S.sheet) { if (ov) ov.remove(); return; }
  const f = S.fish.find((x) => x.id === S.sheet.fishId);
  if (!f) { S.sheet = null; if (ov) ov.remove(); return; }
  if (!ov) { ov = document.createElement("div"); ov.id = "sheet"; ov.className = "overlay"; document.body.appendChild(ov); }
  ov.innerHTML = `<div class="sheet">
    <div class="hd">${U.fishThumbs(f)[0] ? `<img src="${esc(U.fishThumbs(f)[0])}" alt="">` : ""}
      <div><b>${esc(U.fishTitle(f))}</b><div class="muted small">${rs(f.pricePerKg)} ${t("perKg")}${f.sizeNote ? " · " + esc(f.sizeNote) : ""}</div></div></div>
    <div class="muted small">${t("sheet.q")}</div>
    <div class="chips mt-s">${[...new Set([...U.qtyOptions(f), S.sheet.grams])].sort((a, b) => a - b).map((g) =>
      `<button class="chip ${S.sheet.grams === g ? "on" : ""}" data-act="qty" data-g="${g}">${gramsLabel(g)}</button>`).join("")}</div>
    <label class="f">${t("qty.customKg", { min: gramsLabel(U.qtyOptions(f)[0]) })}</label>
    <input id="qcustom" type="number" inputmode="decimal" min="0" step="0.05" placeholder="kg">
    <div class="row between mt"><span class="muted">${t("sheet.price")}</span><span class="big" id="sheetprice">${rs(U.lineAmount(f.pricePerKg, S.sheet.grams))}</span></div>
    <div class="row mt">
      <button class="btn ghost" data-act="sheet-close">${t("sheet.cancel")}</button>
      <button class="btn green grow" data-act="sheet-ok">${S.sheet.editing ? t("sheet.update") : t("sheet.add")}</button>
    </div></div>`;
}

function sheetOk() {
  const { fishId, grams } = S.sheet;
  const sf = S.fish.find((x) => x.id === fishId);
  if (sf && grams < U.qtyOptions(sf)[0]) return toast(t("qty.min", { min: gramsLabel(U.qtyOptions(sf)[0]) }));
  const cur = S.cart.find((c) => c.fishId === fishId);
  if (cur) cur.grams = grams; else S.cart.push({ fishId, grams });
  saveCart();
  S.sheet = null;
  drawSheet();
  renderNav();
  if (S.view === "home") drawGrid(); else render();
  toast(t("toast.added"));
}

// ---- cart + checkout
function cartLines() {
  return S.cart.map((c) => {
    const f = S.fish.find((x) => x.id === c.fishId);
    if (!f || f.available === false || catSoon(f)) return { missing: true, c, f };
    return { f, grams: c.grams, amount: U.lineAmount(f.pricePerKg, c.grams) };
  });
}

function cartHtml() {
  if (!S.cart.length) {
    return `<div class="center"><div style="font-size:48px">🛒</div><div>${t("cart.empty")}</div>
      <button class="btn mt" data-act="nav" data-v="home">${t("cart.browse")}</button></div>`;
  }
  const all = cartLines();
  const lines = all.filter((l) => !l.missing);
  const tot = U.orderTotals(lines, Number(S.settings.deliveryCharge));
  const ck = S.checkout;
  const threshold = Number(S.settings.prepaidThreshold);
  const prepaidRequired = tot.total > threshold;
  const upiId = (S.settings.upiId || "").trim();

  const base = U.firstBookingDate();
  const maxDate = U.addDays(base, U.BOOKING_DAYS);
  const dates = [0, 1, 2].map((i) => U.addDays(base, i));
  const closed = new Set(S.settings.closedDates || []);
  if (!ck.date || closed.has(ck.date) || ck.date < base || ck.date > maxDate) ck.date = dates.find((d) => !closed.has(d)) || null;
  const chipDates = dates.includes(ck.date) || !ck.date ? dates : [...dates, ck.date];
  const dayPrefix = (d) => (d === U.istDate(0) ? t("cart.today") : d === U.istDate(1) ? t("cart.tomorrow") : "");
  if (prepaidRequired) ck.pay = "upi_now"; else if (!ck.pay) ck.pay = "cod";

  const a = S.profile?.address;
  const payOpts = prepaidRequired ? ["upi_now"] : ["cod", "upi_delivery", "upi_now"];

  const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent("Taajify")}&am=${tot.total}&cu=INR&tn=${encodeURIComponent("Taajify order")}`;

  return `<div class="topbar"><h2 style="margin:0">${t("cart.title")}</h2></div>
  <div class="box">
    ${all.map((l, i) => l.missing
      ? `<div class="line"><div class="grow">${esc(l.f ? U.fishTitle(l.f) : t("cart.item"))} <span class="badge cancelled">${t("out")}</span></div>
          <button class="btn sm ghost" data-act="cart-del" data-i="${i}">${t("cart.remove")}</button></div>`
      : `<div class="line">
          ${U.fishThumbs(l.f)[0] ? `<img class="thumb" src="${esc(U.fishThumbs(l.f)[0])}" alt="">` : ""}
          <div class="grow"><b>${esc(l.f.nameBn)}</b>${l.f.nameEn ? ` <span class="muted">(${esc(l.f.nameEn)})</span>` : ""}
            <div class="muted small">${gramsLabel(l.grams)} × ${rs(l.f.pricePerKg)}${t("perKg")}</div>
            <div class="row mt-s"><button class="btn sm light" data-act="add" data-id="${l.f.id}">${t("cart.change")}</button>
              <button class="btn sm ghost" data-act="cart-del" data-i="${i}">${t("cart.remove")}</button></div></div>
          <b>${rs(l.amount)}</b></div>`).join("")}
  </div>

  <div class="box"><h3>${t("cart.date")}</h3>
    <div class="chips">${chipDates.map((d) =>
      `<button class="chip ${ck.date === d ? "on" : ""} ${closed.has(d) ? "off" : ""}" data-act="date" data-v="${d}">${dayPrefix(d)}${dateLabel(d)}</button>`).join("")}</div>
    <label class="f">${t("cart.pickDate")}</label>
    <input type="date" id="pick-date" min="${base}" max="${maxDate}" value="${ck.date || ""}">
    <h3 class="mt">${t("cart.slot")}</h3>
    <div class="chips">${U.SLOTS.map((s) => `<button class="chip ${ck.slot === s ? "on" : ""}" data-act="slot" data-v="${s}">${s}</button>`).join("")}</div>
    <label class="f">${t("cart.pickTime")}</label>
    <input type="time" id="pick-time" value="${esc(ck.customTime)}">
  </div>

  <div class="box"><h3>${t("cart.address")}</h3>
    ${a ? `<div><b>${esc(S.profile.name)}</b> · ${esc(S.profile.phone)}</div>
        <div class="muted">${esc(a.room)}, ${esc(a.area)}${a.landmark ? " (" + esc(a.landmark) + ")" : ""}</div>` : `<div class="banner">${t("cart.noaddr")}</div>`}
    ${a && U.inDeliveryArea(a.lat, a.lng, S.settings) === false ? `<div class="banner err mt-s">${t("place.far")}</div>` : ""}
    <button class="btn sm ghost mt-s" data-act="edit-address" data-back="cart">${a ? t("cart.editAddr") : t("cart.setAddr")}</button>
  </div>

  <div class="box"><h3>${t("cart.payment")}</h3>
    ${prepaidRequired ? `<div class="banner">${t("cart.prepaid", { amount: rs(threshold) })}</div>` : ""}
    <div class="chips mt-s">${payOpts.map((p) =>
      `<button class="chip ${ck.pay === p ? "on" : ""}" data-act="pay" data-v="${p}">${t("pay." + p)}</button>`).join("")}</div>
    ${ck.pay === "upi_now" ? (upiId ? `
      <div class="box" style="background:var(--green-soft);border:0">
        <div>${t("cart.sendTo", { amount: "<b>" + rs(tot.total) + "</b>" })}</div>
        <div class="row between mt-s"><code style="font-size:16px">${esc(upiId)}</code>
          <button class="btn sm ghost" data-act="copy" data-v="${esc(upiId)}">${t("cart.copy")}</button></div>
        <a class="btn block green mt-s" href="${esc(upiLink)}">${t("cart.openUpi")}</a>
        <label class="f">${t("cart.utr")}</label>
        <input id="utr" type="text" autocomplete="off" maxlength="24" value="${esc(ck.utr)}" placeholder="${t("cart.utrEx")}">
        <div class="small muted mt-s" style="text-align:center">${t("cart.or")}</div>
        <label class="f">${t("cart.proof")}</label>
        ${ck.proof ? `<div class="row"><img class="thumb" style="width:70px;height:70px" src="${esc(ck.proof)}" alt=""><button class="btn sm ghost" data-act="proof-clear">${t("cart.proofRemove")}</button></div>`
          : `<input id="proof-file" type="file" accept="image/*">`}
        <div class="small muted mt-s">${t("cart.proofNote")}</div>
      </div>` : `<div class="banner err">${t("cart.noUpi")}</div>`) : ""}
  </div>

  <div class="box"><h3>${t("cart.remarks")}</h3>
    <textarea id="remarks" maxlength="300" placeholder="${t("cart.remarksPh")}">${esc(ck.remarks)}</textarea>
  </div>

  <div class="box">
    <div class="line"><span>${t("cart.fish")}</span><span>${rs(tot.subtotal)}</span></div>
    <div class="line"><span>${t("cart.delivery")}</span><span>${rs(tot.delivery)}</span></div>
    <div class="line tot"><span>${t("cart.total")}</span><span>${rs(tot.total)}</span></div>
    <div class="muted small mt-s">${t("cart.cutoff")}</div>
    <button class="btn green block mt" data-act="place" ${S.placing ? "disabled" : ""}>${t("cart.place")} · ${rs(tot.total)}</button>
  </div>`;
}

async function placeOrder() {
  if (S.placing) return;
  if (S.settings.bookingOpen === false) return toast(t("place.closed"));
  const all = cartLines();
  if (!all.length) return;
  if (all.some((l) => l.missing)) return toast(t("place.missing"));
  const a = S.profile?.address;
  if (!a || !S.profile.name) return toast(t("place.addr"));
  const ck = S.checkout;
  if (U.inDeliveryArea(a.lat, a.lng, S.settings) === false) return toast(t("place.far"));
  if (!ck.date) return toast(t("place.date"));
  if (!ck.slot) return toast(t("place.slot"));
  if ((S.settings.closedDates || []).includes(ck.date)) return toast(t("place.dateClosed"));

  const tot = U.orderTotals(all, Number(S.settings.deliveryCharge));
  const prepaidRequired = tot.total > Number(S.settings.prepaidThreshold);
  const pay = prepaidRequired ? "upi_now" : ck.pay;
  let utr = "";
  if (pay === "upi_now") {
    if (!(S.settings.upiId || "").trim()) return toast(t("place.noUpi"));
    utr = (val("utr") || ck.utr).trim();
    if (utr && !/^[A-Za-z0-9]{10,24}$/.test(utr)) return toast(t("place.utr"));
    if (!utr && !ck.proof) return toast(t("place.proofNeed"));
  }

  const order = {
    uid: S.user.uid,
    customerName: S.profile.name,
    phone: S.profile.phone,
    address: { type: a.type || "home", area: a.area, room: a.room, landmark: a.landmark || "", lat: a.lat ?? null, lng: a.lng ?? null },
    items: all.map((l) => ({ fishId: l.f.id, nameBn: l.f.nameBn, nameEn: l.f.nameEn || "", grams: l.grams, pricePerKg: l.f.pricePerKg, amount: l.amount })),
    subtotal: tot.subtotal,
    deliveryCharge: tot.delivery,
    total: tot.total,
    deliveryDate: ck.date,
    deliverySlot: ck.slot,
    payment: { method: pay, status: pay === "upi_now" ? "submitted" : "pending", utr, ...(pay === "upi_now" && ck.proof ? { proof: ck.proof } : {}) },
    status: "placed",
    createdAt: serverTimestamp()
  };
  const remarks = (val("remarks") || ck.remarks || "").trim().slice(0, 300);
  if (remarks) order.remarks = remarks;

  S.placing = true;
  render();
  try {
    const ref = await addDoc(collection(db, "orders"), order);
    S.lastOrder = { id: ref.id, date: order.deliveryDate, slot: order.deliverySlot, total: order.total, pay };
    S.cart = [];
    saveCart();
    S.checkout = { date: null, slot: null, pay: null, utr: "", proof: "", customTime: "", remarks: "" };
    S.placing = false;
    go("done");
  } catch (e) {
    console.error(e);
    S.placing = false;
    render();
    toast(e.code === "permission-denied" ? t("place.denied") : t("place.fail"));
  }
}

function doneHtml() {
  const o = S.lastOrder;
  return `<div class="center"><div style="font-size:60px">✅</div>
    <h2 style="color:var(--text);margin:6px 0">${t("done.title")}</h2>
    ${o ? `<div>${t("done.no")} <b>#${U.shortId(o.id)}</b></div>
      <div class="muted mt-s">${dateLabel(o.date)}, ${esc(o.slot)}</div>
      <div class="muted">${t("done.total")} ${rs(o.total)}</div>
      ${o.pay === "upi_now" ? `<div class="banner ok mt">${t("done.verify")}</div>` : ""}` : ""}
    <button class="btn block mt" data-act="nav" data-v="orders">${t("done.orders")}</button>
    <button class="btn block ghost mt-s" data-act="nav" data-v="home">${t("done.more")}</button></div>`;
}

// ---- orders
const createdMs = (o) => o.createdAt?.toMillis?.() ?? Date.now();

function payText(o) {
  const p = o.payment || {};
  if (o.status === "cancelled") {
    if (p.method !== "upi_now") return "";
    if (p.status === "refunded") return t("paytxt.refunded");
    if (p.status === "void") return "";
    return t("paytxt.refund");
  }
  if (p.status === "paid" || o.codCollected) return t("paytxt.paid");
  if (p.status === "not_received") return `<span style="color:var(--danger);font-weight:600">${t("paytxt.notrecv")}</span>`;
  if (p.method === "upi_now") return t("paytxt.verify");
  return `${p.method ? t("pay." + p.method) : ""} · ${t("paytxt.onDelivery")}`;
}

function rateForm(o) {
  const v = S.rv[o.id] || (S.rv[o.id] = { r: 0, rr: "" });
  const row = (k, n) => `<div class="stars">${[1, 2, 3, 4, 5].map((i) =>
    `<button class="${i <= n ? "on" : ""}" data-act="rstar" data-id="${o.id}" data-k="${k}" data-n="${i}">★</button>`).join("")}</div>`;
  return `<div class="box" style="background:var(--green-soft);border:0">
    <b>${t("rate.ask")}</b>
    <div class="small mt-s">${t("rate.taajify")}</div>${row("r", v.r)}
    <textarea data-rv="rr" data-id="${o.id}" maxlength="300" placeholder="${t("rate.remarks")}">${esc(v.rr)}</textarea>
    <button class="btn green block mt-s" data-act="rate-submit" data-id="${o.id}">${t("rate.submit")}</button></div>`;
}

function resubHtml(o) {
  const p = o.payment || {};
  if (p.method !== "upi_now" || p.status !== "not_received" || ["cancelled", "delivered"].includes(o.status)) return "";
  const has = (S.rsProof || {})[o.id];
  return `<div class="box mt-s" style="background:#fff7e6;border:0"><div class="small"><b>${t("resub.title")}</b></div>
    <input id="rs-utr-${o.id}" type="text" maxlength="40" placeholder="UTR" class="mt-s">
    ${has ? `<img class="thumb" style="width:60px;height:60px;margin-top:6px" src="${esc(has)}" alt="">` : ""}
    <input id="rs-file-${o.id}" type="file" accept="image/*" class="mt-s">
    <button class="btn sm green mt-s" data-act="resub" data-id="${o.id}">${t("resub.send")}</button></div>`;
}
async function resubmit(id) {
  const o = S.orders.find((x) => x.id === id);
  if (!o) return;
  const utr = (document.getElementById("rs-utr-" + id)?.value || "").trim().slice(0, 40);
  const proof = (S.rsProof || {})[id] || "";
  if (!utr && !proof) return toast(t("resub.need"));
  try {
    await updateDoc(doc(db, "orders", id), { payment: { method: "upi_now", status: "submitted", utr, ...(proof ? { proof } : {}) } });
    if (S.rsProof) delete S.rsProof[id];
    toast(t("resub.sent"));
  } catch (e) { console.error(e); toast(t("rate.fail")); }
}

function orderCard(o) {
  const cancelled = o.status === "cancelled";
  const idx = U.STATUS_FLOW.indexOf(o.status);
  const stepper = cancelled ? "" : `<div class="steps">${U.STATUS_FLOW.map((s, i) =>
    `<div class="${i <= idx ? "done" : ""}"><i></i>${t("st." + s)}</div>`).join("")}</div>`;
  const cancellable = U.canCancel(o);
  const pt = payText(o);
  const stars = (n) => `<span style="color:#f0a500;font-size:18px">${"★".repeat(n)}${"☆".repeat(5 - n)}</span>`;
  const rateBlock = o.status === "delivered" ? (o.rating ? `
      <div class="mt-s"><div>${t("rate.yours")}: ${stars(o.rating)}</div>${o.ratingRemark ? `<div class="small muted">${esc(o.ratingRemark)}</div>` : ""}</div>`
    : rateForm(o)) : "";
  const reasonLine = cancelled && o.cancelReason
    ? `<div class="small mt-s">${t("orders.reason")}: <b>${t("reason." + o.cancelReason)}</b>${o.cancelNote ? " – " + esc(o.cancelNote) : ""}</div>` : "";
  return `<div class="box">
    <div class="row between"><b>#${U.shortId(o.id)}</b><span class="badge ${cancelled ? "cancelled" : o.status === "delivered" ? "delivered" : ""}">${t("st." + o.status)}</span></div>
    <div class="small mt-s"><b>📅 ${dateLabel(o.deliveryDate)}</b> · ${esc(o.deliverySlot)}</div>
    ${stepper}${reasonLine}
    ${o.remarks ? `<div class="small mt-s">📝 ${esc(o.remarks)}</div>` : ""}
    <div class="mt-s">${(o.items || []).map((i) =>
      `<div class="line"><span>${esc(U.fishTitle(i))} · ${gramsLabel(i.grams)}</span><span>${rs(i.amount)}</span></div>`).join("")}
      <div class="line"><span class="muted">${t("cart.delivery")}</span><span>${rs(o.deliveryCharge)}</span></div>
      <div class="line tot"><span>${t("cart.total")}</span><span>${rs(o.total)}</span></div></div>
    ${pt ? `<div class="small mt-s">${pt}</div>` : ""}
    ${resubHtml(o)}
    ${rateBlock}
    <div class="row wrap mt-s">
      ${cancellable ? `<button class="btn sm danger" data-act="cancel" data-id="${o.id}">${t("orders.cancel")}</button>
        <span class="small muted">${t("orders.until", { date: dateLabel(o.deliveryDate) })}</span>` : ""}
      <button class="btn sm ghost" data-act="reorder" data-id="${o.id}">${t("orders.reorder")}</button>
    </div></div>`;
}

function ordersHtml() {
  const list = [...S.orders].sort((a, b) => createdMs(b) - createdMs(a));
  return `<div class="topbar"><h2 style="margin:0">${t("orders.title")}</h2></div>
    ${list.length ? list.map(orderCard).join("") : `<div class="center">${t("orders.none")}</div>`}`;
}

function openCancel(id) {
  const o = S.orders.find((x) => x.id === id);
  if (!o || !U.canCancel(o)) return toast(t("orders.cantCancel"));
  S.cancelFor = { id, reason: "", note: "" };
  drawCancel();
}

function drawCancel() {
  let ov = document.getElementById("cancelsheet");
  if (!S.cancelFor) { if (ov) ov.remove(); return; }
  if (!ov) { ov = document.createElement("div"); ov.id = "cancelsheet"; ov.className = "overlay"; document.body.appendChild(ov); }
  const c = S.cancelFor;
  ov.innerHTML = `<div class="sheet"><h3 style="margin:0 0 6px">${t("cancel.title")}</h3>
    <div class="muted small">${t("cancel.why")}</div>
    <div class="chips mt-s">${U.CANCEL_REASONS.map((r) =>
      `<button class="chip ${c.reason === r ? "on" : ""}" data-act="creason" data-v="${r}">${t("reason." + r)}</button>`).join("")}</div>
    <label class="f">${t("cancel.note")}</label>
    <textarea id="cancel-note" maxlength="200">${esc(c.note)}</textarea>
    <div class="row mt"><button class="btn ghost" data-act="cancel-close">${t("cancel.back")}</button>
      <button class="btn danger grow ${c.reason ? "" : "disabled"}" data-act="cancel-ok">${t("cancel.confirm")}</button></div></div>`;
}

async function cancelOrder() {
  const c = S.cancelFor;
  if (!c || !c.reason) return;
  const o = S.orders.find((x) => x.id === c.id);
  if (!o || !U.canCancel(o)) { S.cancelFor = null; drawCancel(); return toast(t("orders.cantCancel")); }
  const patch = { status: "cancelled", cancelledAt: serverTimestamp(), cancelReason: c.reason };
  const note = (val("cancel-note") || c.note).trim().slice(0, 200);
  if (note) patch.cancelNote = note;
  try {
    const b = writeBatch(db);
    b.update(doc(db, "orders", c.id), patch);
    if (o.deliveryPartnerUid) b.update(doc(db, "deliveries", c.id), { status: "cancelled" });
    await b.commit();
    S.cancelFor = null;
    drawCancel();
    toast(t("orders.cancelled"));
  } catch (e) {
    console.error(e);
    toast(t("orders.cancelFail"));
  }
}

async function submitRating(id) {
  const o = S.orders.find((x) => x.id === id);
  const v = S.rv[id];
  if (!o || !v || !v.r) return toast(t("rate.pick"));
  const patch = { rating: v.r };
  const remark = v.rr.trim().slice(0, 300);
  if (remark) patch.ratingRemark = remark;
  try {
    const b = writeBatch(db);
    b.update(doc(db, "orders", id), patch);
    // Public product review: shown under each product in the order.
    b.set(doc(db, "reviews", id), {
      uid: auth.currentUser.uid, name: String(o.customerName || "").trim().split(/\s+/)[0] || "Customer",
      rating: v.r, remark, fishIds: [...new Set((o.items || []).map((i) => i.fishId).filter(Boolean))].slice(0, 30),
      createdAt: serverTimestamp()
    });
    await b.commit();
    loadRatings();
    toast(t("rate.thanks"));
  } catch (e) { console.error(e); toast(t("rate.fail")); }
}

function reorder(id) {
  const o = S.orders.find((x) => x.id === id);
  if (!o) return;
  let added = 0;
  for (const it of o.items || []) {
    const f = S.fish.find((x) => x.id === it.fishId);
    if (!f || f.available === false || catSoon(f)) continue;
    const cur = S.cart.find((c) => c.fishId === it.fishId);
    if (cur) cur.grams = it.grams; else S.cart.push({ fishId: it.fishId, grams: it.grams });
    added++;
  }
  saveCart();
  if (!added) return toast(t("reorder.none"));
  go("cart");
}

// ---- profile + address
function profileHtml() {
  const a = S.profile?.address;
  const wa = U.cleanPhone(S.settings.whatsapp || "");
  return `<div class="topbar"><h2 style="margin:0">${t("profile.title")}</h2></div>
    <div class="box row">
      ${S.profile?.photo ? `<img class="avatar" src="${esc(S.profile.photo)}" alt="">` : `<div class="avatar">${esc((S.profile?.name || "?").trim().charAt(0).toUpperCase())}</div>`}
      <div class="grow"><b>${esc(S.profile?.name || "")}</b><div class="muted">${esc(S.profile?.phone || "")}</div>
        <label class="small" style="color:var(--teal);cursor:pointer;font-weight:600">${t("profile.photo")}<input id="photo-file" type="file" accept="image/*" style="display:none"></label></div>
    </div>
    <div class="box"><h3>${t("cart.address")}</h3>
      ${a ? `<div>${esc(a.room)}, ${esc(a.area)}${a.landmark ? " (" + esc(a.landmark) + ")" : ""}</div>
        ${a.lat != null ? `<a class="small" target="_blank" rel="noopener" href="${esc(U.mapsView(a))}">${t("profile.map")}</a>` : ""}`
        : `<div class="muted">${t("cart.noaddr")}</div>`}
      <div><button class="btn sm ghost mt-s" data-act="edit-address" data-back="profile">${a ? t("cart.editAddr") : t("cart.setAddr")}</button></div>
    </div>
    ${S.user && /@taajify\.app$/.test(S.user.email || "") ? `<div class="box"><h3>${t("pe.title")}</h3><div class="muted small">${t("pe.hint")}</div>
      ${S.profile?.pendingEmail ? `<div class="small mt-s">${t("pe.pending")} <b>${esc(S.profile.pendingEmail)}</b></div>` : ""}
      <input id="pe-email" type="email" autocomplete="email" placeholder="${t("login.emailHint")}" class="mt-s">
      <button class="btn sm mt-s" data-act="email-add">${t("pe.add")}</button></div>` : ""}
    <div class="box"><h3>${t("profile.language")}</h3>${langChips()}</div>
    ${wa.length === 10 ? `<a class="btn block light mt" target="_blank" rel="noopener" href="https://wa.me/91${wa}">${t("profile.wa")}</a>` : ""}
    <button class="btn block ghost mt" data-act="logout">${t("profile.logout")}</button>`;
}

function addressHtml() {
  const a = S.addrDraft || (S.addrDraft = { ...(S.profile?.address || { type: "home", area: "", room: "", landmark: "", lat: null, lng: null }) });
  const types = [["home", t("addr.home")], ["office", t("addr.office")], ["other", t("addr.other")]];
  return `<div class="topbar"><img class="wm" src="images/wordmark.png" alt="Taajify"></div>
    <div class="box"><h3>${t("addr.title")}</h3>
      ${S.profile?.name ? "" : `<label class="f">${t("addr.name")}</label><input id="ad-name" type="text" autocomplete="name">`}
      <button class="btn block ghost mt-s" data-act="locate">${t("addr.locate")}</button>
      <div id="loc-status" class="small muted mt-s">${a.lat != null ? locOk(a) : t("addr.locHint")}</div>
      <label class="f">${t("addr.type")}</label>
      <div class="chips">${types.map(([v, l]) => `<button class="chip ${a.type === v ? "on" : ""}" data-act="atype" data-v="${v}">${l}</button>`).join("")}</div>
      <label class="f">${t("addr.room")}</label>
      <input id="ad-room" type="text" value="${esc(a.room)}" placeholder="${t("addr.roomEx")}">
      <label class="f">${t("addr.area")}</label>
      <textarea id="ad-area">${esc(a.area)}</textarea>
      <label class="f">${t("addr.landmark")}</label>
      <input id="ad-landmark" type="text" value="${esc(a.landmark || "")}">
      <button class="btn green block mt" data-act="save-address">${t("addr.save")}</button>
      ${S.profile?.address ? `<button class="btn ghost block mt-s" data-act="nav" data-v="${S.returnTo}">${t("addr.back")}</button>` : ""}
    </div>`;
}
const locOk = (a) => U.inDeliveryArea(a.lat, a.lng, S.settings) === false
  ? `<b style="color:var(--danger)">${t("addr.far")}</b>`
  : `${t("addr.locOk")} · <a target="_blank" rel="noopener" href="${esc(U.mapsView(a))}">${t("profile.map")}</a>`;

function locate() {
  const st = document.getElementById("loc-status");
  if (!navigator.geolocation) { st.textContent = t("addr.noGeo"); return; }
  st.textContent = t("addr.locating");
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lat = +pos.coords.latitude.toFixed(6), lng = +pos.coords.longitude.toFixed(6);
    Object.assign(S.addrDraft, { lat, lng });
    if (U.inDeliveryArea(lat, lng, S.settings) === false) { st.innerHTML = locOk(S.addrDraft); return; }
    st.innerHTML = locOk(S.addrDraft) + " · " + t("addr.finding");
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat}&lon=${lng}&accept-language=${getLang()}`);
      const j = await r.json();
      const ta = document.getElementById("ad-area");
      if (j.display_name && ta && (!ta.value.trim() || S.addrDraft.auto)) {
        ta.value = j.display_name;
        S.addrDraft.auto = true;
      }
      st.innerHTML = locOk(S.addrDraft) + " · " + t("addr.check");
    } catch (e) {
      st.innerHTML = locOk(S.addrDraft) + " · " + t("addr.manual");
    }
  }, (err) => {
    st.textContent = err.code === 1 ? t("addr.denied") : t("addr.locFail");
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
}

async function saveAddress() {
  const a = S.addrDraft;
  a.room = val("ad-room").trim();
  a.area = val("ad-area").trim();
  a.landmark = val("ad-landmark").trim();
  const name = S.profile?.name || val("ad-name").trim();
  if (!name) return toast(t("addr.needName"));
  if (!a.room) return toast(t("addr.needRoom"));
  if (!a.area) return toast(t("addr.needArea"));
  if (a.lat == null) return toast(t("addr.needPin"));
  if (U.inDeliveryArea(a.lat, a.lng, S.settings) === false) return toast(t("addr.far"));
  const clean = { type: a.type || "home", area: a.area, room: a.room, landmark: a.landmark, lat: a.lat ?? null, lng: a.lng ?? null };
  try {
    await setDoc(doc(db, "users", S.user.uid), { name, phone: S.profile.phone, address: clean }, { merge: true });
    S.profile = { ...S.profile, name, address: clean };
    if (S.interested === true) {
      // Keep the "I'm interested" record in step with the address the customer just saved.
      updateDoc(doc(db, "interested", S.user.uid), {
        name, phone: S.profile.phone || "", area: [clean.room, clean.area].filter(Boolean).join(", ").slice(0, 280), lat: clean.lat ?? null, lng: clean.lng ?? null
      }).catch((e) => console.error(e));
    }
    S.addrDraft = null;
    toast(t("addr.saved"));
    const back = S.returnTo;
    S.returnTo = "home";
    go(back);
  } catch (e) { console.error(e); toast(t("addr.saveFail")); }
}

// ---------------------------------------------------------------- events
document.addEventListener("click", (e) => {
  if (!e.target.closest(".searchwrap")) {
    const sg = document.getElementById("suggest");
    if (sg) sg.classList.add("hidden");
  }
  if (e.target.id === "sheet") { S.sheet = null; drawSheet(); return; }
  if (e.target.id === "cancelsheet") { S.cancelFor = null; drawCancel(); return; }
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const d = el.dataset;
  if (!S.user && ["add", "fab-add", "padd", "wish"].includes(d.act)) { askSignIn(d.act === "wish" ? "wish" : "cart", d.id); return; }
  switch (d.act) {
    case "signin": document.getElementById("snack")?.classList.remove("show"); S.wantLogin = true; go("login"); break;
    case "guest-back": S.pending = null; S.wantLogin = false; go("home"); break;
    case "interest": submitInterest(); break;
    case "nav": if (d.v === "address") S.addrDraft = null; go(d.v); break;
    case "forgot": S.authDraft = readAuth(); S.authMode = "forgot"; render(); break;
    case "forgot-back": S.authMode = "login"; render(); break;
    case "email-add": addProfileEmail(); break;
    case "authmode": S.authDraft = readAuth(); S.authMode = d.v; render(); break;
    case "lang": S.authDraft = readAuth(); setLang(d.v); render(); break;
    case "cat": S.cat = d.v; updateHome(); break;
    case "open": openProduct(d.id); break;
    case "back": closeProduct(); break;
    case "pwtoggle": {
      const inp = document.getElementById("a-pw");
      if (!inp) break;
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      el.classList.toggle("on", show);
      break;
    }
    case "proof-clear": S.checkout.proof = ""; render(); break;
    case "pick": {
      const f = S.fish.find((x) => x.id === d.id);
      S.search = f ? f.nameBn : "";
      const q = document.getElementById("q"); if (q) q.value = S.search;
      drawSuggest(); drawGrid(); break;
    }
    case "add": openSheet(d.id); break;
    case "wish": toggleWish(d.id, el); break;
    case "wish-view": document.getElementById("snack")?.classList.remove("show"); go("wish"); break;
    case "install":
      if (deferredInstall) { const dp = deferredInstall; deferredInstall = null; dp.prompt(); dp.userChoice.finally(updateInstall); updateInstall(); }
      else if (isIOS()) iosGuide();
      break;
    case "install-x": try { localStorage.setItem(INST_KEY, String(Date.now())); } catch (x) { /* ignore */ } updateInstall(); break;
    case "ios-ok": document.getElementById("iosguide")?.remove(); break;
    case "resub": resubmit(d.id); break;
    case "share": shareProduct(d.id); break;
    case "fab-add": { const f = S.fish.find((x) => x.id === d.id); if (f) setQty(d.id, (S.qsel || {})[d.id] || qMin(f), el); break; }
    case "fab-plus": { const c = S.cart.find((x) => x.fishId === d.id), f = S.fish.find((x) => x.id === d.id); if (c && f) { S.popId = d.id; setQty(d.id, c.grams + qStep(f)); } break; }
    case "fab-minus": { const c = S.cart.find((x) => x.fishId === d.id), f = S.fish.find((x) => x.id === d.id); if (c && f) { S.popId = d.id; setQty(d.id, c.grams - qStep(f)); } break; }
    case "pqty": { S.pq = S.pq || {}; S.pq[S.productId] = Number(d.g); render(); break; }
    case "padd": {
      const f = S.fish.find((x) => x.id === d.id); if (!f) break;
      const g = (S.pq || {})[d.id] ?? qMin(f);
      if (g < qMin(f)) return toast(t("qty.min", { min: gramsLabel(qMin(f)) }));
      const had = S.cart.find((x) => x.fishId === d.id);
      if (had) had.grams = g; else { S.cart.push({ fishId: d.id, grams: g }); flyToCart(el); }
      saveCart(); renderNav(); toast(t("toast.added")); render(); break;
    }
    case "qty": S.sheet.grams = Number(d.g); drawSheet(); break;
    case "sheet-close": S.sheet = null; drawSheet(); break;
    case "sheet-ok": sheetOk(); break;
    case "cart-del": S.cart.splice(Number(d.i), 1); saveCart(); render(); break;
    case "date": S.checkout.date = d.v; render(); break;
    case "slot": S.checkout.slot = d.v; S.checkout.customTime = ""; render(); break;
    case "pay": S.checkout.pay = d.v; render(); break;
    case "copy": navigator.clipboard?.writeText(d.v).then(() => toast(t("copied"))); break;
    case "place": placeOrder(); break;
    case "cancel": openCancel(d.id); break;
    case "creason": S.cancelFor.note = val("cancel-note"); S.cancelFor.reason = d.v; drawCancel(); break;
    case "cancel-close": S.cancelFor = null; drawCancel(); break;
    case "cancel-ok": cancelOrder(); break;
    case "rstar": { const v = S.rv[d.id]; if (v) { v[d.k] = Number(d.n); render(); } break; }
    case "rate-submit": submitRating(d.id); break;
    case "reorder": reorder(d.id); break;
    case "edit-address": S.addrDraft = null; S.returnTo = d.back || "profile"; go("address"); break;
    case "locate": locate(); break;
    case "atype":
      S.addrDraft.type = d.v;
      document.querySelectorAll('[data-act="atype"]').forEach((b) => b.classList.toggle("on", b === el));
      break;
    case "save-address": saveAddress(); break;
    case "logout": if (confirm(t("profile.confirmLogout"))) { S.pending = null; signOut(auth); } break;
  }
});

document.addEventListener("input", (e) => {
  if (e.target.id === "qcustom" && S.sheet) {
    S.sheet.grams = Math.max(0, Math.round(Number(e.target.value) * 1000));
    const f = S.fish.find((x) => x.id === S.sheet.fishId), pe = document.getElementById("sheetprice");
    if (f && pe) pe.textContent = rs(U.lineAmount(f.pricePerKg, S.sheet.grams));
    document.querySelectorAll("#sheet .chip").forEach((c) => c.classList.remove("on"));
  } else if (e.target.id === "pcustom") {
    const f = S.fish.find((x) => x.id === S.productId); if (!f) return;
    S.pq = S.pq || {}; S.pq[f.id] = Math.max(0, Math.round(Number(e.target.value) * 1000));
    const pe = document.getElementById("ppr"); if (pe) pe.textContent = rs(U.lineAmount(f.pricePerKg, S.pq[f.id]));
    document.querySelectorAll("#pchips .chip").forEach((c) => c.classList.remove("on"));
  } else if (e.target.id === "q") { S.search = e.target.value; drawSuggest(); drawGrid(); }
  else if (e.target.id === "utr") S.checkout.utr = e.target.value;
  else if (e.target.id === "remarks") S.checkout.remarks = e.target.value;
  else if (e.target.dataset && e.target.dataset.rv && S.rv[e.target.dataset.id]) S.rv[e.target.dataset.id][e.target.dataset.rv] = e.target.value;
  else if (e.target.id === "cancel-note" && S.cancelFor) S.cancelFor.note = e.target.value;
  else if (e.target.id === "ad-area" && S.addrDraft) S.addrDraft.auto = false;
});

document.addEventListener("change", (e) => {
  const id = e.target.id;
  if (e.target.dataset && e.target.dataset.act === "qsel") {
    const fid = e.target.dataset.id;
    if (e.target.value === "custom") { openSheet(fid); drawGrid(); return; }
    S.qsel = S.qsel || {}; S.qsel[fid] = Number(e.target.value);
    const c = S.cart.find((x) => x.fishId === fid);
    if (c) { c.grams = Number(e.target.value); saveCart(); renderNav(); }
    drawGrid();
  } else if (id === "pick-date") {
    const v = e.target.value;
    if ((S.settings.closedDates || []).includes(v)) { toast(t("place.dateClosed")); return render(); }
    S.checkout.date = v || null; render();
  } else if (id === "pick-time") {
    S.checkout.customTime = e.target.value;
    S.checkout.slot = e.target.value ? U.fmtTime(e.target.value) : null; render();
  } else if (id.startsWith("rs-file-")) {
    const file = e.target.files[0], oid = id.slice(8);
    if (!file) return;
    U.resizeImage(file, 900, 0.7).then((url) => { (S.rsProof = S.rsProof || {})[oid] = url; const keep = document.getElementById("rs-utr-" + oid)?.value || ""; render(); const n = document.getElementById("rs-utr-" + oid); if (n) n.value = keep; }).catch(() => toast(t("profile.photoFail")));
  } else if (id === "proof-file") {
    const file = e.target.files[0];
    if (!file) return;
    U.resizeImage(file, 900, 0.7).then((url) => { S.checkout.proof = url; render(); }).catch(() => toast(t("profile.photoFail")));
  } else if (id === "photo-file") {
    const file = e.target.files[0];
    if (!file) return;
    U.resizeImage(file, 256, 0.8).then(async (url) => {
      await setDoc(doc(db, "users", S.user.uid), { photo: url }, { merge: true });
      S.profile = { ...S.profile, photo: url };
      render();
    }).catch((x) => { console.error(x); toast(t("profile.photoFail")); });
  }
});

document.addEventListener("submit", (e) => {
  if (e.target.id === "auth-form") { e.preventDefault(); doAuth(); }
  if (e.target.id === "forgot-form") { e.preventDefault(); doForgot(); }
});

U.registerSW();
