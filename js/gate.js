// Login gate shared by the admin and delivery pages. Shows a login form, then checks the role stored in roles/{uid}.
import { auth, db, onAuthStateChanged, signInWithEmailAndPassword, signOut, doc, getDoc } from "./fb.js";
import { esc, loginToEmail, toast } from "./util.js";
import { authErrorText } from "./i18n.js";

const TXT = {
  en: { id: "Phone number or email", pw: "Password", login: "Log in", denied: "This account is not allowed on this page.",
    setup: "Setup:", setupBody: "Firebase console → Firestore → collection roles → document ID = the UID below → field role (string) =",
    copyUid: "Copy UID", out: "Log out", copied: "UID copied", loading: "Loading…" },
  bn: { id: "ফোন নম্বর বা ইমেইল", pw: "পাসওয়ার্ড", login: "লগ ইন", denied: "${X().denied}",
    setup: "সেটআপ:", setupBody: "Firebase console → Firestore → collection roles → document ID = নিচের UID → field role (string) =",
    copyUid: "UID কপি", out: "লগ আউট", copied: "UID কপি হয়েছে", loading: "লোড হচ্ছে…" }
};

// lang: optional function returning "en" or "bn" (admin page is English only, so it is omitted there).
export function startGate({ root, role, title, onReady, lang = () => "en" }) {
  const X = () => TXT[lang()] || TXT.en;
  let cleanup = null;

  function loginView(msg = "") {
    root.innerHTML = `
      <div class="login">
        <img class="logo" src="images/wordmark.png" alt="Taajify">
        <h2 style="margin:6px 0 0">${esc(title)}</h2>
        <form id="gate-form" autocomplete="on">
          <label class="f">${X().id}</label>
          <input id="gate-id" type="text" inputmode="email" autocomplete="username" required>
          <label class="f">${X().pw}</label>
          <input id="gate-pw" type="password" autocomplete="current-password" required>
          ${msg ? `<div class="banner err">${esc(msg)}</div>` : ""}
          <button class="btn block mt" type="submit">${X().login}</button>
        </form>
      </div>`;
    document.getElementById("gate-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector("button");
      btn.disabled = true;
      try {
        await signInWithEmailAndPassword(auth, loginToEmail(document.getElementById("gate-id").value), document.getElementById("gate-pw").value);
      } catch (err) {
        loginView(authErrorText(err, lang()));
      }
    });
  }

  function deniedView(user) {
    root.innerHTML = `
      <div class="login">
        <img class="logo" src="images/wordmark.png" alt="Taajify">
        <div class="banner err mt">${X().denied}</div>
        <div class="box small" style="text-align:left">
          <b>${X().setup}</b> ${X().setupBody} <code>${esc(role)}</code>
          <div class="mt-s"><code id="uid" style="word-break:break-all">${esc(user.uid)}</code></div>
          <button class="btn sm ghost mt-s" id="copy-uid">${X().copyUid}</button>
        </div>
        <button class="btn block ghost mt" id="gate-out">${X().out}</button>
      </div>`;
    document.getElementById("gate-out").onclick = () => signOut(auth);
    document.getElementById("copy-uid").onclick = () => {
      navigator.clipboard?.writeText(user.uid).then(() => toast(X().copied));
    };
  }

  onAuthStateChanged(auth, async (user) => {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    if (!user) { loginView(); return; }
    root.innerHTML = `<div class="center">${X().loading}</div>`;
    let r = null;
    try {
      const s = await getDoc(doc(db, "roles", user.uid));
      r = s.exists() ? s.data() : null;
    } catch (e) { console.error(e); }
    if (!r || r.role !== role || r.active === false) { deniedView(user); return; }
    cleanup = onReady(user, r) || null;
  });

  return { signOut: () => signOut(auth) };
}
