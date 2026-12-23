let open = null;
const count = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const people = role => {
  const p = open && DB.person(open); if (p?.role === role) return person(p);
  return html`<h1>${role === "client" ? "Clients" : "Caretakers"}</h1><div class="grid sec">${DB.data.people.filter(p => p.role === role).map(p => html`<article class="card"><div class="who">${img(p.photo, p.name)}<div><h2>${p.name}</h2><p class="mut">${p.area}</p></div></div>
    <p>${role === "caretaker" ? html`Account ${chip(p.status)} ` : ""}ID ${p.doc ? chip(p.doc.status) : html`<span class="chip bad">Missing</span>`}</p>
    <p class="mut row">${role === "client" ? count(DB.data.pets.filter(x => x.owner === p.id).length, "pet") + ", " : ""}${count(DB.data.bookings.filter(b => b[role] === p.id).length, "booking")}</p><div class="row"><button class="btn" data-act="open" data-id="${p.id}">View ${p.name}</button></div></article>`)}</div>`;
};
const person = p => html`<button class="btn ol" data-act="back">Back to list</button><div class="who sec">${img(p.photo, p.name, true)}<div><h1>${p.name}</h1><p class="mut">${p.area}</p></div></div>
  ${facts([["Phone", p.phone], ["Address", p.address], ["About", p.bio], ["Experience", p.years != null && `${p.years} years`], ["Services", p.services?.map(s => DB.service(s).name).join(", ")]])}
  <section class="sec"><h2>ID proof</h2>${p.doc ? html`<p>${p.doc.type} ${chip(p.doc.status)}</p>${p.doc.file ? html`<div class="row"><button class="btn" data-act="id" data-id="${p.id}">Open ID</button></div>` : html`<p class="mut">File deleted. The result is kept.</p>`}` : html`<p class="mut">No ID added yet.</p>`}</section>
  ${p.role === "caretaker" ? html`<section class="sec"><h2>Account</h2><p>${chip(p.status)}</p><div class="row">${p.status !== "approved" ? html`<button class="btn gr" data-act="care" data-id="${p.id}" data-s="approved">Approve</button>` : html`<button class="btn ol" data-act="care" data-id="${p.id}" data-s="suspended">Suspend</button>`}${p.status === "pending" ? html`<button class="btn ol" data-act="care" data-id="${p.id}" data-s="rejected">Reject</button>` : ""}</div></section>`
    : html`<section class="sec"><h2>Pets</h2>${DB.data.pets.filter(x => x.owner === p.id).map(x => html`<article class="card" style="margin-bottom:16px"><div class="who">${img(x.photo, x.name)}<div><h3>${x.name}</h3><p class="mut">${[x.breed, x.kind, x.age && `${x.age} years`, x.size].filter(Boolean).join(", ")}</p></div></div>${facts([["Behaviour", x.behaviour], ["Care notes", x.care]])}<div class="sec"><h3>Vaccines</h3>${vaccineTable(DB.petVax(x.id))}</div></article>`)}</section>`}
  <section class="sec"><h2>Bookings</h2>${bookings(DB.data.bookings.filter(b => b[p.role] === p.id))}</section>`;
const bookings = list => list.length ? html`<div class="scroll"><table><tr><th>When</th><th>Service</th><th>Client and pet</th><th>Caretaker</th><th>Amount</th><th>Status</th><th></th></tr>${[...list].sort((a, b) => b.start - a.start).map(b => html`<tr><td>${when(b.start)}</td><td>${bookingLine(b)}</td><td>${DB.person(b.client).name}, ${DB.pet(b.pet).name}</td><td>${DB.person(b.caretaker).name}</td><td>${rs(b.amount)}</td><td>${chip(b.status)}</td><td>${["requested", "confirmed", "in_progress"].includes(b.status) ? html`<button class="btn ol" data-act="cancel" data-id="${b.id}">Cancel</button>` : ""}</td></tr>`)}</table></div>` : html`<p class="mut">No bookings yet.</p>`;
site({
  title: "Admin",
  tabs: {
    "Caretakers": () => people("caretaker"), "Clients": () => people("client"),
    "Bookings": () => html`<h1>Bookings</h1><div class="sec">${bookings(DB.data.bookings)}</div>`,
    "Activity log": () => html`<h1>Activity log</h1><p class="lead">Every time an ID is opened or an account is changed, it is recorded here.</p>${DB.data.log.length ? html`<div class="scroll"><table><tr><th>Time</th><th>Action</th><th>Person</th></tr>${DB.data.log.slice(0, 200).map(l => html`<tr><td>${when(l.at)}</td><td>${l.action}</td><td>${l.who}</td></tr>`)}</table></div>` : html`<p>Nothing yet. Open an ID to see it logged.</p>`}`
  },
  acts: {
    open(d, S) { open = d.id; S.draw(); scrollTo(0, 0); }, back(d, S) { open = null; S.draw(); },
    id(d) { const x = DB.openId(d.id); showDoc(`${DB.person(d.id).name}: ${x.type}`, x.file, html`${x.status !== "verified" ? html`<button class="btn gr" data-act="review" data-id="${d.id}" data-s="verified">Mark verified</button><button class="btn ol" data-act="review" data-id="${d.id}" data-s="rejected">Reject</button>` : html`<button class="btn ol" data-act="forget" data-id="${d.id}">Delete file, keep result</button>`}`); },
    review(d, S) { DB.reviewId(d.id, d.s); dlg.close(); S.draw(); toast("ID marked " + d.s); },
    forget(d, S) { DB.deleteId(d.id); dlg.close(); S.draw(); toast("ID file deleted"); },
    care(d, S) { DB.setCaretaker(d.id, d.s); S.draw(); toast("Caretaker " + d.s); },
    cancel(d, S) { DB.setStatus(d.id, "cancelled", "admin"); S.draw(); toast("Booking cancelled"); }
  }
});
