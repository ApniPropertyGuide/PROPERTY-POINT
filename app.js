import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc, onSnapshot, query, where } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import { firebaseConfig, OWNER_PHONE, OWNER_EMAIL } from "./firebase-config.js?v=4";

const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app), st = getStorage(app);
const $ = id => document.getElementById(id);
const TYPES = ["Single room", "1 RK", "1 BHK", "2 BHK", "3 BHK", "Shop", "Office", "PG / Hostel", "Other"];
const OWN = location.hash === "#owner";            // owner login lives at  yoursite.com/#owner  (no link to it anywhere)
const WA = OWNER_PHONE.replace(/\D/g, "");
let isOwner = false, L = [], M = [], unsubs = [], editId = null, editMedia = [], uname = "", delId = null;

const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e };
const rupee = n => "₹" + Number(n || 0).toLocaleString("en-IN");
const msg = (t, c) => { $("msg").textContent = t || ""; $("msg").className = "msg " + (c || "") };
const step = s => ["s1", "s3"].forEach(i => $(i).hidden = i !== s);
const view = m => { $("auth").hidden = m; $("main").hidden = !m };
window.addEventListener("hashchange", () => location.reload());

$("atitle").textContent = OWN ? "Owner login" : "Login or register";
TYPES.forEach(t => { $("fType").append(new Option(t, t)); });
$("ft").append(new Option("All types", "")); TYPES.forEach(t => $("ft").append(new Option(t, t)));

/* ---------- Login with Google ---------- */
const gp = new GoogleAuthProvider(); gp.setCustomParameters({ prompt: "select_account" });
$("google").onclick = async () => {
  msg("");
  try { await signInWithPopup(auth, gp) }
  catch (e) {
    if (["auth/popup-blocked", "auth/operation-not-supported-in-environment"].includes(e.code)) return signInWithRedirect(auth, gp);
    if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(e.code)) return;
    msg("Couldn’t sign in with Google (" + (e.code || "error") + ").", "err");
  }
};
$("saveName").onclick = async () => {
  const n = $("nm").value.trim(), ph = $("ph").value.trim();
  if (n.length < 2) return msg("Please enter your full name.", "err");
  if (!/^[6-9]\d{9}$/.test(ph)) return msg("Enter a valid 10-digit mobile number.", "err");
  const u = auth.currentUser;
  try { await setDoc(doc(db, "members", u.uid), { name: n, phone: "+91" + ph, email: u.email || "", joined: Date.now() }) }
  catch (e) { return msg("Couldn’t create your account. Please try again.", "err") }
  uname = n; enter();
};
$("out").onclick = () => signOut(auth);

onAuthStateChanged(auth, async u => {
  unsubs.forEach(f => f()); unsubs = [];
  if (!u) { view(false); step("s1"); return }
  isOwner = !!u.email && u.emailVerified && u.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
  if (OWN && !isOwner) {
    const who = u.email || "unknown account", why = !u.emailVerified ? " (email not verified)" : "";
    await signOut(auth);
    return msg(/YOUR_OWNER/i.test(OWNER_EMAIL) ? "The owner email is not set in firebase-config.js yet." : "Access denied. You signed in as " + who + why + ", but the owner account is different. Choose the owner Google account.", "err");
  }
  if (isOwner && !OWN) { await signOut(auth); return msg("You are the owner. Open the owner login (add #owner to the web address).", "err") }
  if (!isOwner) {
    const m = await getDoc(doc(db, "members", u.uid));
    if (!m.exists()) { $("nm").value = u.displayName || ""; view(false); step("s3"); return }
    uname = m.data().name;
  }
  enter();
});

/* ---------- Main screen ---------- */
function enter() {
  view(true); msg("");
  $("who").textContent = isOwner ? "Owner" : uname;
  $("role").textContent = isOwner ? "OWNER" : "MEMBER";
  $("ownerPanel").hidden = !isOwner;
  const lq = isOwner ? collection(db, "listings") : query(collection(db, "listings"), where("status", "==", "active"));
  unsubs.push(onSnapshot(lq, s => { L = s.docs.map(d => ({ id: d.id, ...d.data() })); render() }, () => { }));
  if (isOwner) unsubs.push(onSnapshot(collection(db, "members"), s => {
    M = s.docs.map(d => d.data()).sort((a, b) => (b.joined || 0) - (a.joined || 0)); custList()
  }, () => { }));
}
function custList() {
  const b = $("custList"); b.replaceChildren(); $("custSum").textContent = "👥 Registered customers (" + M.length + ")";
  if (!M.length) return b.append(el("p", "muted", "No customers have registered yet."));
  for (const u of M) {
    const ph = String(u.phone || "").replace(/\D/g, ""), r = el("div", "crow");
    r.append(el("strong", null, u.name || "—"), el("span", "muted", " · +" + ph + (u.email ? " · " + u.email : "") + " · " + new Date(u.joined || 0).toLocaleDateString("en-IN")));
    const a = el("a", "btn wa", "WhatsApp"); a.href = "https://wa.me/" + ph; a.target = "_blank"; a.rel = "noopener noreferrer"; r.append(a); b.append(r);
  }
}
function render() {
  if ($("main").hidden) return;
  const box = $("list"); box.replaceChildren();
  const t = $("ft").value, q = $("q").value.trim().toLowerCase(), mx = parseInt($("mx").value, 10), so = $("so").value;
  const a = L.filter(p => (!t || p.type === t) && (!q || ((p.title || "") + " " + (p.area || "")).toLowerCase().includes(q)) && !(mx > 0 && p.rent > mx));
  a.sort(so === "low" ? (x, y) => x.rent - y.rent : so === "high" ? (x, y) => y.rent - x.rent : (x, y) => (y.created || 0) - (x.created || 0));
  if (!a.length) { const e = el("div", "empty", isOwner ? "No properties yet. Use “Add a property” above." : "No properties available right now. Please check back soon."); e.style.gridColumn = "1/-1"; return box.append(e) }
  for (const p of a) {
    const c = el("article", "card prop");
    if (p.media && p.media.length) {
      const g = el("div", "gal");
      for (const m of p.media) { if (!/^https:\/\//.test(m.url || "")) continue; const n = document.createElement(m.v ? "video" : "img"); if (m.v) { n.controls = true; n.preload = "metadata"; n.playsInline = true } else { n.loading = "lazy"; n.alt = p.title || "Property photo" } n.src = m.url; g.append(n) }
      if (g.children.length) c.append(g);
    }
    const top = el("div", "meta"); top.append(el("span", "pill", p.type || "Property"));
    if (p.suit && p.suit !== "Anyone") top.append(el("span", "pill", p.suit));
    if (isOwner) top.append(el("span", "pill" + (p.status === "active" ? "" : " off"), p.status === "active" ? "Listed" : "Unlisted"));
    c.append(top, el("h3", null, p.title));
    const ml = el("a", "muted", "📍 " + p.area + " · View on map"); ml.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(p.area + ", Narela, Delhi"); ml.target = "_blank"; ml.rel = "noopener noreferrer"; c.append(ml);
    const r = el("div", "rent", rupee(p.rent)); r.append(el("small", null, " / month")); c.append(r);
    if (p.deposit) c.append(el("div", "muted", "Deposit: " + rupee(p.deposit)));
    if (p.desc) c.append(el("div", null, p.desc));
    const acts = el("div", "acts");
    if (isOwner) {
      const ed = el("button", "ghost", "Edit"); ed.onclick = () => startEdit(p);
      const tg = el("button", "ghost", p.status === "active" ? "Unlist" : "Relist"); tg.onclick = () => updateDoc(doc(db, "listings", p.id), { status: p.status === "active" ? "unlisted" : "active" });
      const dl = el("button", "danger", delId === p.id ? "Tap again to delete" : "Delete");
      dl.onclick = () => { if (delId === p.id) { delId = null; deleteDoc(doc(db, "listings", p.id)) } else { delId = p.id; render(); setTimeout(() => { if (delId === p.id) { delId = null; render() } }, 4000) } };
      acts.append(ed, tg, dl); c.append(acts);
    } else {
      const w = el("a", "btn wa", "💬 Contact on WhatsApp");
      w.href = "https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi, I’m " + uname + ". I’m interested in your property “" + p.title + "” in " + p.area + " (" + rupee(p.rent) + "/month) listed on Property Point.");
      w.target = "_blank"; w.rel = "noopener noreferrer"; c.append(w);
    }
    box.append(c);
  }
}
["ft", "so"].forEach(i => $(i).onchange = render); ["q", "mx"].forEach(i => $(i).oninput = render);

/* ---------- Owner: add / edit listings ---------- */
function shrink(f) {
  return new Promise(res => {
    if (!/^image\/(jpeg|png|webp)/.test(f.type)) return res(f);
    const im = new Image(), u = URL.createObjectURL(f);
    im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => res(b && b.size < f.size ? b : f), "image/jpeg", .82) };
    im.onerror = () => { URL.revokeObjectURL(u); res(f) }; im.src = u;
  });
}
function startEdit(p) {
  editId = p.id; editMedia = p.media || [];
  $("fTitle").value = p.title || ""; $("fArea").value = p.area || ""; $("fRent").value = p.rent || ""; $("fDep").value = p.deposit || "";
  $("fType").value = p.type || TYPES[0]; $("fFor").value = p.suit || "Anyone"; $("fDesc").value = p.desc || ""; $("fMedia").value = "";
  $("add").textContent = "Save changes"; $("cancelEdit").hidden = false; $("addBox").open = true; $("addBox").scrollIntoView({ behavior: "smooth" });
}
function endEdit() { editId = null; editMedia = []; $("add").textContent = "List property"; $("cancelEdit").hidden = true; ["fTitle", "fArea", "fRent", "fDep", "fDesc", "fMedia"].forEach(i => $(i).value = "") }
$("cancelEdit").onclick = endEdit;
$("add").onclick = async () => {
  const m = $("addMsg"); m.className = "msg";
  const title = $("fTitle").value.trim(), area = $("fArea").value.trim(), rent = parseInt($("fRent").value, 10), deposit = parseInt($("fDep").value, 10) || 0;
  if (!title || !area || !(rent > 0)) { m.textContent = "Title, area and rent are required."; m.classList.add("err"); return }
  try {
    const files = [...$("fMedia").files].slice(0, 6), media = [];
    if (files.length) {
      m.textContent = "Uploading…"; $("add").disabled = true;
      for (const [i, f] of files.entries()) {
        if (f.size > 25 * 1048576) throw "size";
        const r = ref(st, "listings/" + Date.now() + "_" + i + "_" + f.name.replace(/[^\w.]/g, "_"));
        await uploadBytes(r, await shrink(f)); media.push({ url: await getDownloadURL(r), v: f.type.startsWith("video/") });
      }
    }
    const d = { title, area, rent, deposit, type: $("fType").value, suit: $("fFor").value, desc: $("fDesc").value.trim() };
    if (editId) await updateDoc(doc(db, "listings", editId), { ...d, media: files.length ? media : editMedia });
    else await addDoc(collection(db, "listings"), { ...d, media, status: "active", created: Date.now() });
    m.textContent = editId ? "Changes saved ✓" : "Listed ✓"; m.classList.add("ok"); endEdit();
  } catch (e) { m.textContent = e === "size" ? "Each file must be under 25 MB." : "Couldn’t save. Check the files and try again."; m.classList.add("err") }
  $("add").disabled = false;
};
