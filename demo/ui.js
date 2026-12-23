// Shared page pieces. html`` escapes every value, so typed text can never run as code.
class Raw { constructor(s) { this.s = s; } }
const esc = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(esc).join("") : v == null || v === false ? "" : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? esc(v[i]) : ""), ""));
const $ = s => document.querySelector(s), dlg = $("#dlg");
const rs = n => "₹" + n.toLocaleString("en-IN");
const when = t => new Date(t).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const date = d => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const NAMES = { requested: "Waiting for reply", confirmed: "Confirmed", in_progress: "In progress", completed: "Completed", declined: "Declined", cancelled: "Cancelled", pending: "Pending", approved: "Approved", rejected: "Rejected", suspended: "Suspended", verified: "Verified" };
const chip = s => html`<span class="chip ${["confirmed", "in_progress", "approved", "verified", "completed"].includes(s) ? "ok" : ["requested", "pending"].includes(s) ? "wait" : "bad"}">${NAMES[s]}</span>`;
const img = (src, alt, big) => src ? html`<img class="ph ${big ? "big" : ""}" src="${src}" alt="${alt}">` : html`<div class="ph ${big ? "big" : ""}"></div>`;
const facts = rows => html`<dl>${rows.filter(r => r[1]).map(r => html`<dt>${r[0]}</dt><dd>${r[1]}</dd>`)}</dl>`;
const bookingLine = b => { const s = DB.service(b.service); return `${s.name}${b.qty > 1 ? `, ${b.qty} ${s.unit}s` : ""}`; };
const opts = (list, sel) => list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return html`<option value="${v}" ${v === sel ? "selected" : ""}>${l}</option>`; });
const vaccineTable = list => list.length ? html`<div class="scroll"><table><tr><th>Vaccine</th><th>Given</th><th>Next due</th><th>Record</th></tr>${list.map(v => html`<tr><td>${v.name}</td><td>${date(v.given)}</td><td>${v.due ? date(v.due) : "Not set"} ${v.due && v.due < DB.today() ? html`<span class="chip bad">Overdue</span>` : ""}</td><td>${v.file ? html`<button class="btn ol" data-act="record" data-id="${v.id}">View</button>` : "No file"}</td></tr>`)}</table></div>` : html`<p class="mut">No vaccines recorded.</p>`;

const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 3500); };
const openDialog = c => { dlg.innerHTML = esc(c); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
const showDoc = (title, src, extra = "") => openDialog(html`<h2>${title}</h2><img class="doc" src="${src}" alt="${title}"><div class="row">${extra}<button class="btn ol" data-act="close">Close</button></div>`);

// Shrinks a chosen photo, which also strips hidden data such as GPS location.
const readPhoto = async (file, max = 700) => {
  if (!file?.size) return null;
  let b; try { b = await createImageBitmap(file); } catch { throw Error("Choose a JPG or PNG image."); }
  const k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", .75);
};

function site({ title, role, tabs, acts = {}, forms = {} }) {
  let tab = Object.keys(tabs)[0], me = role && DB.data.people.find(p => p.role === role).id;
  const S = { get me() { return me; }, draw, go(t) { tab = t; draw(); } };
  function draw() {
    $("#app").innerHTML = esc(html`<div class="bar">Example site with made-up data. Do not enter real IDs.</div>
      <header><div class="top"><a class="logo" href="../index.html">Wagwala<small>${title}</small></a>
      ${role ? html`<label>Viewing as <select id="me">${opts(DB.data.people.filter(p => p.role === role).map(p => [p.id, p.name]), me)}</select></label>` : ""}</div>
      <nav aria-label="Sections">${Object.keys(tabs).map(t => html`<button data-tab="${t}" ${t === tab ? new Raw('aria-current="page"') : ""}>${t}</button>`)}</nav></header>
      <main>${tabs[tab](S)}</main>`);
  }
  const run = async (fn, form) => { try { await fn(); } catch (e) { const el = form?.querySelector(".err"); if (el) el.textContent = e.message; else toast(e.message); } };
  acts = { close: () => dlg.close(), record: d => { const v = DB.data.vaccines.find(x => x.id === d.id); showDoc(v.name + " record", v.file); }, ...acts };
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-tab]"), a = e.target.closest("[data-act]");
    if (t) { S.go(t.dataset.tab); $("[aria-current]").focus(); scrollTo(0, 0); }
    if (a) run(() => acts[a.dataset.act](a.dataset, S));
  });
  document.addEventListener("change", e => { if (e.target.id === "me") { me = e.target.value; draw(); } });
  document.addEventListener("submit", e => { e.preventDefault(); const f = e.target; run(() => forms[f.dataset.form](new FormData(f), f.dataset, S), f); });
  // Another tab changed the data: refresh, unless someone is typing here.
  addEventListener("storage", e => { if (e.key === DB.KEY || e.key === null) { DB.load(); if (!dlg.open && !document.activeElement?.matches("input,textarea,select")) draw(); } });
  draw(); return S;
}

// Used by both the client and the caretaker site.
const idCard = p => html`<section class="sec"><h2>ID proof</h2>${p.doc ? html`<p>${p.doc.type} ${chip(p.doc.status)}</p>` : html`<p class="mut">No ID added yet.</p>`}
  ${p.doc?.status !== "verified" ? html`<form class="narrow" data-form="id"><label>Document type<select name="type">${opts(["Driving licence", "Voter ID", "PAN card", "Passport", "Masked Aadhaar"])}</select></label>
  <label>Photo of a sample document<input type="file" name="file" accept="image/*" required></label><p class="err" role="alert"></p><div class="row"><button class="btn">Send for checking</button></div></form>` : ""}
  <p class="note">Only the admin can open this file, and each opening is logged.</p></section>`;
const saveIdForm = async (f, d, S) => { const file = await readPhoto(f.get("file"), 1000); if (!file) throw Error("Choose an image."); DB.saveId(S.me, f.get("type"), file); S.draw(); toast("ID sent for checking"); };
