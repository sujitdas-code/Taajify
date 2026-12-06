// Login gate shared by the admin and delivery pages. Shows a login form, then checks the role stored in roles/{uid}.
import { auth, db, onAuthStateChanged, signInWithEmailAndPassword, signOut, doc, getDoc } from "./fb.js";
import { esc, loginToEmail, authErrorText, toast } from "./util.js";

export function startGate({ root, role, title, onReady }) {
  let cleanup = null;

  function loginView(msg = "") {
    root.innerHTML = `
      <div class="login">
        <img class="logo" src="images/wordmark.png" alt="Taajify">
        <h2 style="margin:6px 0 0">${esc(title)}</h2>
        <form id="gate-form" autocomplete="on">
          <label class="f">ফোন নম্বর বা ইমেইল</label>
          <input id="gate-id" type="text" inputmode="email" autocomplete="username" required>
          <label class="f">পাসওয়ার্ড</label>
          <input id="gate-pw" type="password" autocomplete="current-password" required>
          ${msg ? `<div class="banner err">${esc(msg)}</div>` : ""}
          <button class="btn block mt" type="submit">লগ ইন</button>
        </form>
      </div>`;
    document.getElementById("gate-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector("button");
      btn.disabled = true;
      try {
        await signInWithEmailAndPassword(auth, loginToEmail(document.getElementById("gate-id").value), document.getElementById("gate-pw").value);
      } catch (err) {
        loginView(authErrorText(err));
      }
    });
  }

  function deniedView(user) {
    root.innerHTML = `
      <div class="login">
        <img class="logo" src="images/wordmark.png" alt="Taajify">
        <div class="banner err mt">এই অ্যাকাউন্টের এই পেজে ঢোকার অনুমতি নেই।</div>
        <div class="box small" style="text-align:left">
          <b>অ্যাডমিন সেটআপ:</b> Firebase console → Firestore → collection <code>roles</code> → document ID = নিচের UID →
          field <code>role</code> (string) = <code>${esc(role)}</code>।
          <div class="mt-s"><code id="uid" style="word-break:break-all">${esc(user.uid)}</code></div>
          <button class="btn sm ghost mt-s" id="copy-uid">UID কপি</button>
        </div>
        <button class="btn block ghost mt" id="gate-out">লগ আউট</button>
      </div>`;
    document.getElementById("gate-out").onclick = () => signOut(auth);
    document.getElementById("copy-uid").onclick = () => {
      navigator.clipboard?.writeText(user.uid).then(() => toast("UID কপি হয়েছে"));
    };
  }

  onAuthStateChanged(auth, async (user) => {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    if (!user) { loginView(); return; }
    root.innerHTML = '<div class="center">লোড হচ্ছে…</div>';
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
