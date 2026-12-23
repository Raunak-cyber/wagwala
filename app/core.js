// Shared by the three sites: database connection, login, files and page pieces.
// These pages only DISPLAY data. Who may see what is enforced in the database (supabase/schema.sql).
class Raw { constructor(s) { this.s = s; } }
const esc = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(esc).join("") : v == null || v === false ? "" : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// html`` escapes every value, so typed text can never run as code.
const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? esc(v[i]) : ""), ""));
const $ = s => document.querySelector(s), dlg = $("#dlg"), SITE = document.body.dataset.site;
const TITLES = { client: "", caretaker: "for caretakers", admin: "admin" };
const rs = n => "₹" + n.toLocaleString("en-IN");
const when = t => new Date(t).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const date = d => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"); };
const NAMES = { requested: "Waiting for reply", confirmed: "Confirmed", in_progress: "In progress", completed: "Completed", declined: "Declined", cancelled: "Cancelled", pending: "Pending", approved: "Approved", rejected: "Rejected", suspended: "Suspended", verified: "Verified" };
const chip = s => html`<span class="chip ${["confirmed", "in_progress", "approved", "verified", "completed"].includes(s) ? "ok" : ["requested", "pending"].includes(s) ? "wait" : "bad"}">${NAMES[s]}</span>`;
const facts = rows => html`<dl>${rows.filter(r => r[1] != null && r[1] !== "" && r[1] !== false).map(r => html`<dt>${r[0]}</dt><dd>${r[1]}</dd>`)}</dl>`;
const tel = p => p && html`<a href="tel:+91${p}">${p}</a>`;
const opts = (list, sel) => list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return html`<option value="${v}" ${v === sel ? "selected" : ""}>${l}</option>`; });
const about = p => [p.breed, p.kind, p.age_years != null && `${p.age_years} years`, p.size].filter(Boolean).join(", ");
const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 4000); };
const openDialog = c => { dlg.innerHTML = esc(c); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
const CLOSE = html`<button type="button" class="btn ol" data-act="close">Close</button>`, ERR = html`<p class="err" role="alert"></p>`;

// ---------- Database ----------
const badKey = /^sb_secret_/.test(SUPABASE_KEY) || (() => { try { return JSON.parse(atob(SUPABASE_KEY.split(".")[1])).role === "service_role"; } catch { return false; } })();
const sb = SUPABASE_URL && SUPABASE_KEY && !badKey ? supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: "wagwala-" + SITE } }) : null;
const friendly = e => {
  const m = e?.message || "Something went wrong.";
  if (/failed to fetch|networkerror|load failed/i.test(m)) return "No connection. Check your internet and try again.";
  if (/invalid login/i.test(m)) return "Wrong email or password.";
  if (e.code === "email_not_confirmed") return "Open the confirmation link in your email first.";
  if (e.code === "email_address_not_authorized") return "Emails are not set up for this site yet. Contact Wagwala.";
  if (/phone_check/.test(m)) return "Enter a 10-digit Indian mobile number.";
  if (/violates check constraint/.test(m)) return "One of the details is not valid. Check the form.";
  if (/row-level security|permission denied/.test(m)) return "You do not have access to do that.";
  return m;
};
const q = async p => { const { data, error } = await p; if (error) throw Error(friendly(error)); return data; };
const rpc = (name, args) => q(sb.rpc(name, args));

// ---------- Private files: shown through links that expire ----------
const links = new Map();
const loadPics = async (bucket, paths) => {
  const need = [...new Set(paths.filter(p => p && !(links.get(bucket + p)?.until > Date.now())))];
  if (!need.length) return;
  const { data } = await sb.storage.from(bucket).createSignedUrls(need, 3600);
  for (const d of data || []) if (d.signedUrl) links.set(bucket + d.path, { url: d.signedUrl, until: Date.now() + 3e6 });
};
const pic = (path, alt, big) => { const l = path && links.get("photos" + path); return l ? html`<img class="ph ${big ? "big" : ""}" src="${l.url}" alt="${alt}">` : html`<div class="ph ${big ? "big" : ""}"></div>`; };
const showFile = async (bucket, path, title, extra = "") => {
  const { signedUrl } = await q(sb.storage.from(bucket).createSignedUrl(path, 60));
  openDialog(html`<h2>${title}</h2>${/\.pdf$/.test(path) ? html`<p class="row"><a class="btn gr" href="${signedUrl}" target="_blank" rel="noopener">Open PDF</a></p><p class="mut">This link works for one minute.</p>` : html`<img class="doc" src="${signedUrl}" alt="${title}">`}<div class="row">${extra}${CLOSE}</div>`);
};
// Shrinks photos, which also strips hidden data such as GPS location.
const upload = async (bucket, file, max = 1600) => {
  if (!file?.size) return null;
  let body = file, ext = "pdf";
  if (file.type === "application/pdf" && bucket !== "photos") { if (file.size > 5242880) throw Error("Choose a PDF smaller than 5 MB."); }
  else {
    let b; try { b = await createImageBitmap(file); } catch { throw Error(bucket === "photos" ? "Choose a JPG or PNG photo." : "Choose a JPG, PNG or PDF file."); }
    const k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    body = await new Promise(r => c.toBlob(r, "image/jpeg", .82)); ext = "jpg";
  }
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  await q(sb.storage.from(bucket).upload(path, body, { contentType: body.type }));
  return path;
};
const dropFile = (bucket, path) => path && sb.storage.from(bucket).remove([path]); // tidy-up, fine if it fails
const vaccineTable = (list, edit) => list?.length ? html`<div class="scroll"><table><tr><th>Vaccine</th><th>Given</th><th>Next due</th><th>Record</th></tr>${[...list].sort((a, b) => b.given_on.localeCompare(a.given_on)).map(v => html`<tr><td>${v.vaccine}</td><td>${date(v.given_on)}</td><td>${v.due_on ? date(v.due_on) : "Not set"} ${v.due_on && v.due_on < today() ? html`<span class="chip bad">Overdue</span>` : ""}</td><td>${v.certificate_path ? html`<button class="btn ol" data-act="record" data-path="${v.certificate_path}" data-title="${v.vaccine} record">View</button>` : "No file"}${edit ? html` <button class="link" data-act="dropVaccine" data-id="${v.id}" data-path="${v.certificate_path || ""}" aria-label="Remove ${v.vaccine}">Remove</button>` : ""}</td></tr>`)}</table></div>` : html`<p class="mut">No vaccines recorded.</p>`;

// ---------- Site shell and login ----------
let user = null, S = null;
function site({ tabs, acts = {}, forms = {}, live = [] }) {
  let tab = Object.keys(tabs)[0], view = "login", mfa = null, run = 0, shown = "";
  const head = nav => html`<header><div class="top"><a class="logo" href="../../index.html">Wagwala${TITLES[SITE] ? html`<small>${TITLES[SITE]}</small>` : ""}</a>${user ? html`<button class="btn" data-act="logout">Log out</button>` : ""}</div>${nav || ""}</header>`;
  const show = c => { const s = esc(c); if (s !== shown) { $("#app").innerHTML = s; shown = s; } };
  const pass = (label, auto) => html`<label>${label}<input type="password" name="password" autocomplete="${auto}" minlength="${auto === "new-password" ? 8 : 1}" required></label>`;
  const box = (h, body) => show(html`${head()}<main class="auth"><h1>${h}</h1>${body}</main>`);
  const VIEWS = {
    login: () => box("Log in", html`<form class="card" data-form="login"><label>Email<input type="email" name="email" autocomplete="email" required></label>${pass("Password", "current-password")}${ERR}<div class="row"><button class="btn gr">Log in</button></div></form>
      <p class="row"><button class="link" data-act="view" data-v="forgot">Forgot password?</button></p>${SITE !== "admin" ? html`<p>New here? <button class="link" data-act="view" data-v="signup">Create ${SITE === "client" ? "an account" : "a caretaker account"}</button></p><p class="mut">${SITE === "client" ? html`Want to look after pets? <a href="../caretaker/index.html">Go to the caretaker site</a>` : html`Looking for a caretaker? <a href="../client/index.html">Go to the client site</a>`}</p>` : ""}`),
    signup: () => box(SITE === "client" ? "Create your account" : "Become a caretaker", html`<form class="card" data-form="signup"><label>Full name<input name="name" autocomplete="name" maxlength="80" required></label><label>Email<input type="email" name="email" autocomplete="email" required></label>${pass("Password, at least 8 characters", "new-password")}
      <p class="note">${SITE === "client" ? "A caretaker sees your phone, address and pet details only while a booking with them is confirmed." : "Clients see your name, photo, area and profile. They see your phone number only during a confirmed booking."} Wagwala’s admin can see your account details.</p>${ERR}<div class="row"><button class="btn gr">Create account</button></div></form><p class="row"><button class="link" data-act="view" data-v="login">I already have an account</button></p>`),
    forgot: () => box("Reset your password", html`<form class="card" data-form="forgot"><label>Email<input type="email" name="email" autocomplete="email" required></label>${ERR}<div class="row"><button class="btn gr">Send reset link</button></div></form><p class="row"><button class="link" data-act="view" data-v="login">Back to log in</button></p>`),
    sent: () => box("Check your email", html`<p class="lead">If the address is right, a link is on its way. Open it on this device.</p><button class="btn" data-act="view" data-v="login">Back to log in</button>`),
    newpass: () => box("Choose a new password", html`<form class="card" data-form="newpass">${pass("New password, at least 8 characters", "new-password")}${ERR}<div class="row"><button class="btn gr">Save password</button></div></form>`),
    wrong: () => box("This is a different kind of account", html`<p class="lead">${SITE === "admin" ? "This email is not an admin." : SITE === "client" ? "This email is registered as a caretaker. Use the caretaker site, or log out and use another email." : "This email is registered as a client. Use the client site, or log out and use another email."}</p>${SITE !== "admin" ? html`<a class="btn" href="../${SITE === "client" ? "caretaker" : "client"}/index.html">Go to the ${SITE === "client" ? "caretaker" : "client"} site</a>` : ""}`),
    mfa: () => box(mfa.qr ? "Set up your second step" : "Enter your 6-digit code", html`<form class="card" data-form="mfa">${mfa.qr ? html`<p>Scan this with Google Authenticator or a similar app. You need a code from it at every login.</p><img class="qr" src="${mfa.qr}" alt="QR code for your authenticator app"><p class="mut">Cannot scan? Enter this key: <code>${mfa.secret}</code></p>` : html`<p>Open your authenticator app and type the code for Wagwala.</p>`}<label>Code<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>${ERR}<div class="row"><button class="btn gr">Continue</button></div></form>`)
  };
  const go = v => { view = v; VIEWS[v](); };
  const enter = async () => {
    if (SITE === "admin") {
      if (!await rpc("am_admin")) return go("wrong");
      const lvl = await q(sb.auth.mfa.getAuthenticatorAssuranceLevel());
      if (lvl.currentLevel !== "aal2") {
        const { all } = await q(sb.auth.mfa.listFactors()), ok = all.find(f => f.status === "verified" && f.factor_type === "totp");
        if (ok) mfa = { id: ok.id };
        else { for (const f of all) await sb.auth.mfa.unenroll({ factorId: f.id }); const f = await q(sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Wagwala admin" })); mfa = { id: f.id, qr: f.totp.qr_code, secret: f.totp.secret }; }
        return go("mfa");
      }
    } else { const p = await q(sb.from("profiles").select("role").eq("id", user.id).maybeSingle()); if (p?.role !== SITE) return go("wrong"); }
    view = "in"; await draw();
  };
  const draw = async quiet => {
    if (view !== "in") return;
    const n = ++run, nav = html`<nav aria-label="Sections">${Object.keys(tabs).map(t => html`<button data-tab="${t}" ${t === tab ? new Raw('aria-current="page"') : ""}>${t}</button>`)}</nav>`;
    let body; if (!quiet && !shown.includes("<nav")) show(html`${head(nav)}<main><p class="mut">Loading</p></main>`);
    try { body = await tabs[tab](); } catch (e) { if (quiet) return; body = html`<h1>Could not load this page</h1><p class="lead">${e.message}</p><button class="btn" data-act="retry">Try again</button>`; }
    if (n === run && view === "in" && !(quiet && busy())) show(html`${head(nav)}<main>${body}</main>`);
  };
  const busy = () => dlg.open || document.hidden || document.activeElement?.matches("input,textarea,select");
  S = { draw, get tab() { return tab; }, go: t => { tab = t; return draw(); } };

  const back = () => location.href.split(/[?#]/)[0];
  const start = async session => { user = session.user; await enter(); };
  forms = {
    async login(f) { await start((await q(sb.auth.signInWithPassword({ email: f.get("email").trim(), password: f.get("password") }))).session ? await q(sb.auth.getSession()).then(d => d.session) : null); },
    async signup(f) {
      const d = await q(sb.auth.signUp({ email: f.get("email").trim(), password: f.get("password"), options: { data: { role: SITE, full_name: f.get("name").trim() }, emailRedirectTo: back() } }));
      if (d.session) await start(d.session); else go("sent");
    },
    async forgot(f) { await q(sb.auth.resetPasswordForEmail(f.get("email").trim(), { redirectTo: back() })); go("sent"); },
    async newpass(f) { await q(sb.auth.updateUser({ password: f.get("password") })); toast("Password saved"); await start((await q(sb.auth.getSession())).session); },
    async mfa(f) { try { await q(sb.auth.mfa.challengeAndVerify({ factorId: mfa.id, code: f.get("code") })); } catch { throw Error("That code did not work. Try the newest one."); } mfa = null; await enter(); },
    ...forms
  };
  acts = {
    close: () => dlg.close(), view: d => go(d.v), retry: () => draw(), record: d => showFile("vaccines", d.path, d.title),
    async logout() { await sb.auth.signOut({ scope: "local" }); location.reload(); }, ...acts
  };
  const work = async (btn, fn, form) => {
    if (btn?.disabled) return; if (btn) btn.disabled = true; const el = form?.querySelector(".err"); if (el) el.textContent = "";
    try { await fn(); } catch (e) { if (el?.isConnected) el.textContent = e.message; else toast(e.message); } finally { if (btn) btn.disabled = false; }
  };
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-tab]"), a = e.target.closest("[data-act]");
    if (t) work(null, async () => { await S.go(t.dataset.tab); $("[aria-current]")?.focus(); scrollTo(0, 0); });
    if (a) work(a, () => acts[a.dataset.act]({ ...a.dataset }));
  });
  document.addEventListener("submit", e => { e.preventDefault(); const f = e.target; work(e.submitter || f.querySelector(".btn"), () => forms[f.dataset.form](new FormData(f), { ...f.dataset }), f); });

  if (!sb) return box(badKey ? "Wrong key" : "Not connected yet", html`<p class="lead">${badKey ? "config.js contains a secret key, which would give anyone full access. Delete that key in Supabase now, create a new one, and paste the publishable key here instead." : "Add your Supabase URL and publishable key to app/config.js. The steps are in the README."}</p>`);
  let recovering = false;
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === "PASSWORD_RECOVERY") { recovering = true; user = session.user; setTimeout(() => go("newpass")); }
    if (ev === "SIGNED_OUT" && user) location.reload();
  });
  show(html`${head()}<main><p class="mut">Loading</p></main>`);
  const fault = new URLSearchParams(location.hash.slice(1)).get("error_description");
  sb.auth.getSession().then(async ({ data }) => {
    if (recovering) return;
    if (data.session) try { return await start(data.session); } catch (e) { toast(e.message); }
    go("login"); if (fault) toast(fault);
  });
  // Pick up changes made on other phones.
  const poll = () => { if (view === "in" && live.includes(tab) && !busy()) draw(true); };
  setInterval(poll, 10000); document.addEventListener("visibilitychange", poll);
}

// ---------- Used by both the client and the caretaker site ----------
const loadMe = async () => {
  const p = await q(sb.from("profiles").select("*, private_details(*), id_documents(*)" + (SITE === "caretaker" ? ", caretakers(*)" : "")).eq("id", user.id).single());
  await loadPics("photos", [p.photo_path]);
  return p;
};
const idCard = d => html`<section class="sec"><h2>ID proof</h2>${d ? html`<p>${d.doc_type} ${chip(d.status)}</p>` : html`<p class="mut">No ID added yet.</p>`}
  ${d?.status !== "verified" ? html`<form class="narrow" data-form="id" data-old="${d?.file_path || ""}"><label>Document type<select name="type">${opts(["Driving licence", "Voter ID", "PAN card", "Passport", "Masked Aadhaar"])}</select></label>
  <label>Photo or PDF<input type="file" name="file" accept="image/*,application/pdf" required></label><p class="note">For Aadhaar, upload only the masked version, which hides the first 8 digits. Only Wagwala’s admin can open this file, and each opening is logged.</p>${ERR}<div class="row"><button class="btn">Send for checking</button></div></form>` : ""}</section>`;
const saveId = async (f, d) => {
  const path = await upload("ids", f.get("file")); if (!path) throw Error("Choose a file.");
  try { await rpc("submit_id", { p_type: f.get("type"), p_path: path }); } catch (e) { dropFile("ids", path); throw e; }
  dropFile("ids", d.old); await S.draw(); toast("ID sent for checking");
};
const contactFields = p => html`<label>Area<input name="area" value="${p.area}" placeholder="Dwarka Sector 10" maxlength="80" required></label><label>Phone<input name="phone" type="tel" value="${p.private_details.phone}" autocomplete="tel-national" required></label><label>Address<textarea name="address" maxlength="300" autocomplete="street-address" required>${p.private_details.address}</textarea></label>`;
const savePhone = f => {
  const phone = f.get("phone").replace(/[\s-]/g, "").replace(/^(\+91|0)/, "");
  if (!/^[6-9]\d{9}$/.test(phone)) throw Error("Enter a 10-digit Indian mobile number.");
  return () => q(sb.from("private_details").update({ phone, address: f.get("address").trim() }).eq("id", user.id));
};
