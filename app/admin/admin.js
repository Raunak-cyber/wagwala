let open = null, find = "";
const PEOPLE = "*, private_details(*), id_documents(*), caretakers(*), pets(*, vaccinations(*))";
const BOOK = "*, services(name, unit), pets(name), client:profiles!bookings_client_id_fkey(full_name), caretaker:profiles!bookings_caretaker_id_fkey(full_name)";
const people = async role => {
  if (open?.role === role) return person(open.id);
  let r = sb.from("profiles").select("*, id_documents(status), caretakers(status), pets(id)").eq("role", role).order("created_at", { ascending: false }).limit(200);
  if (find) r = r.ilike("full_name", `%${find.replace(/[%_\\]/g, "\\$&")}%`);
  const list = await q(r); await loadPics("photos", list.map(p => p.photo_path));
  return html`<h1>${role === "client" ? "Clients" : "Caretakers"}</h1><form class="narrow" data-form="find"><label>Search by name<input type="search" name="find" value="${find}"></label><div class="row"><button class="btn ol">Search</button></div></form><p class="mut row">Showing the newest ${list.length}</p><div class="grid sec">${list.map(p => html`<article class="card"><div class="who">${pic(p.photo_path, p.full_name)}<div><h2>${p.full_name || "No name"}</h2><p class="mut">${p.area}</p></div></div>
    <p>${p.caretakers ? html`Account ${chip(p.caretakers.status)} ` : ""}ID ${p.id_documents ? chip(p.id_documents.status) : html`<span class="chip bad">Missing</span>`}</p>${role === "client" ? html`<p class="mut row">Pets: ${p.pets.length}</p>` : ""}<div class="row"><button class="btn" data-act="open" data-id="${p.id}" data-role="${role}">View ${p.full_name}</button></div></article>`)}</div>`;
};
const person = async id => {
  const [p, list] = await Promise.all([q(sb.from("profiles").select(PEOPLE).eq("id", id).single()), q(sb.from("bookings").select(BOOK).or(`client_id.eq.${id},caretaker_id.eq.${id}`).order("start_at", { ascending: false }).limit(200))]), c = p.caretakers, d = p.id_documents;
  await loadPics("photos", [p.photo_path, ...p.pets.map(x => x.photo_path)]);
  return html`<button class="btn ol" data-act="back">Back to list</button><div class="who sec">${pic(p.photo_path, p.full_name, true)}<div><h1>${p.full_name}</h1><p class="mut">${p.area}</p></div></div>
    ${facts([["Joined", when(p.created_at)], ["Phone", tel(p.private_details.phone)], ["Address", p.private_details.address], ["About", c?.bio], ["Experience", c && `${c.experience_years} years`], ["Services", c?.services.join(", ")]])}
    <section class="sec"><h2>ID proof</h2>${d ? html`<p>${d.doc_type} ${chip(d.status)}</p>${d.file_path ? html`<div class="row"><button class="btn" data-act="id" data-id="${id}" data-title="${p.full_name}: ${d.doc_type}" data-s="${d.status}">Open ID</button></div>` : html`<p class="mut">File deleted. The result is kept.</p>`}` : html`<p class="mut">No ID added yet.</p>`}</section>
    ${c ? html`<section class="sec"><h2>Account</h2><p>${chip(c.status)}</p><div class="row">${c.status !== "approved" ? html`<button class="btn gr" data-act="care" data-id="${id}" data-s="approved">Approve</button>` : html`<button class="btn ol" data-act="care" data-id="${id}" data-s="suspended">Suspend</button>`}${c.status === "pending" ? html`<button class="btn ol" data-act="care" data-id="${id}" data-s="rejected">Reject</button>` : html`<button class="btn ol" data-act="care" data-id="${id}" data-s="pending">Unlock profile for changes</button>`}</div></section>`
      : html`<section class="sec"><h2>Pets</h2><div class="pets">${p.pets.map(x => html`<article class="card"><div class="who">${pic(x.photo_path, x.name)}<div><h3>${x.name}</h3><p class="mut">${about(x)}${x.archived ? ", removed by owner" : ""}</p></div></div>${facts([["Behaviour", x.behaviour], ["Care notes", x.care_notes]])}<div class="sec"><h3>Vaccines</h3>${vaccineTable(x.vaccinations)}</div></article>`)}</div>${p.pets.length ? "" : html`<p class="mut">No pets added.</p>`}</section>`}
    <section class="sec"><h2>Bookings</h2>${bookings(list)}</section>`;
};
const bookings = list => list.length ? html`<div class="scroll"><table><tr><th>When</th><th>Service</th><th>Client and pet</th><th>Caretaker</th><th>Amount</th><th>Status</th><th></th></tr>${list.map(b => html`<tr><td>${when(b.start_at)}</td><td>${b.services.name}${b.qty > 1 ? `, ${b.qty} ${b.services.unit}s` : ""}</td><td>${[b.client?.full_name || "Closed account", b.pets?.name].filter(Boolean).join(", ")}</td><td>${b.caretaker?.full_name || "Closed account"}</td><td>${rs(b.amount)}</td><td>${chip(b.status)}</td><td>${["requested", "confirmed", "in_progress"].includes(b.status) ? html`<button class="btn ol" data-act="cancel" data-id="${b.id}">Cancel</button>` : ""}</td></tr>`)}</table></div>` : html`<p class="mut">No bookings yet.</p>`;
site({
  live: ["Caretakers", "Clients", "Bookings", "Activity log"],
  tabs: {
    "Caretakers": () => people("caretaker"), "Clients": () => people("client"),
    "Bookings": async () => html`<h1>Bookings</h1><div class="sec">${bookings(await q(sb.from("bookings").select(BOOK).order("start_at", { ascending: false }).limit(200)))}</div>`,
    async "Activity log"() {
      const list = await q(sb.from("admin_log").select("*").order("id", { ascending: false }).limit(200)), ids = [...new Set(list.map(l => l.target.split("/")[0]))];
      const names = Object.fromEntries((ids.length ? await q(sb.from("profiles").select("id, full_name").in("id", ids)) : []).map(p => [p.id, p.full_name]));
      return html`<h1>Activity log</h1><p class="lead">Every time an ID is opened or an account is changed, it is recorded here.</p>${list.length ? html`<div class="scroll"><table><tr><th>Time</th><th>Action</th><th>About</th></tr>${list.map(l => html`<tr><td>${when(l.at)}</td><td>${l.action}</td><td>${names[l.target.split("/")[0]] || l.target.slice(0, 8)}</td></tr>`)}</table></div>` : html`<p>Nothing yet.</p>`}`;
    }
  },
  acts: {
    async open(d) { open = { id: d.id, role: d.role }; await S.draw(); scrollTo(0, 0); }, back() { open = null; return S.draw(); },
    async id(d) {
      const path = await rpc("admin_open_id", { p_user: d.id });
      await showFile("ids", path, d.title, d.s !== "verified" ? html`<button class="btn gr" data-act="review" data-id="${d.id}" data-s="verified">Mark verified</button><button class="btn ol" data-act="review" data-id="${d.id}" data-s="rejected">Reject</button>` : html`<button class="btn ol" data-act="askForget" data-id="${d.id}">Delete file, keep result</button>`);
    },
    async review(d) { await rpc("admin_review_id", { p_user: d.id, p_status: d.s }); dlg.close(); await S.draw(); toast("ID marked " + d.s); },
    askForget(d) { openDialog(html`<h2>Delete this ID file?</h2><p>The file cannot be brought back. The verified result stays.</p><div class="row"><button class="btn" data-act="forget" data-id="${d.id}">Delete file</button>${CLOSE}</div>`); },
    async forget(d) { const path = await rpc("admin_open_id", { p_user: d.id }); await q(sb.storage.from("ids").remove([path])); await rpc("admin_forget_id_file", { p_user: d.id }); dlg.close(); await S.draw(); toast("ID file deleted"); },
    async care(d) { await rpc("admin_set_caretaker", { p_user: d.id, p_status: d.s }); await S.draw(); toast("Caretaker set to " + d.s); },
    async cancel(d) { await rpc("set_booking_status", { p_booking: d.id, p_status: "cancelled" }); await S.draw(); toast("Booking cancelled"); }
  },
  forms: { async find(f) { find = f.get("find").trim(); await S.draw(); } }
});
