let service = null, services = [], pets = {};
const loadServices = async () => { if (!services.length) services = await q(sb.from("services").select("*").eq("active", true).order("sort")); service ||= services.find(s => s.id === "walking")?.id || services[0]?.id; };
const loadPets = async () => {
  const list = await q(sb.from("pets").select("*, vaccinations(*)").eq("owner_id", user.id).eq("archived", false).order("created_at"));
  pets = Object.fromEntries(list.map(p => [p.id, p])); await loadPics("photos", list.map(p => p.photo_path)); return list;
};
site({
  live: ["My bookings"],
  tabs: {
    async "Find a caretaker"() {
      await loadServices();
      const [list, me, mine] = await Promise.all([rpc("list_caretakers", { p_service: service }), loadMe(), loadPets()]), s = services.find(x => x.id === service);
      await loadPics("photos", list.map(k => k.photo_path));
      const todo = [!(me.private_details.phone && me.private_details.address) && html`<li>Add your phone and address in My details.</li>`, !mine.length && html`<li>Add your dog or cat in My pets.</li>`].filter(Boolean);
      return html`<h1>Find a caretaker</h1>${todo.length ? html`<div class="todo"><b>Before you can book</b><ul>${todo}</ul></div>` : ""}<div class="narrow"><label>Service<select id="svc">${opts(services.map(x => [x.id, `${x.name}, ${rs(x.price)} per ${x.unit}`]), service)}</select></label></div>
        <div class="grid sec">${list.map(k => html`<article class="card"><div class="who">${pic(k.photo_path, k.full_name)}<div><h2>${k.full_name}</h2><p class="mut">${k.area}</p></div></div><p><span class="chip ok">ID verified</span> <span class="chip">${k.reviews ? `${k.rating} out of 5 (${k.reviews})` : "New"}</span></p><p class="row">${k.bio}</p><p class="mut">Experience: ${k.experience_years} years</p>
          <div class="row"><button class="btn" data-act="book" data-id="${k.id}" data-name="${k.full_name}">Book ${s.name.toLowerCase()}</button></div></article>`)}</div>${list.length ? "" : html`<p>No approved caretaker offers this yet. Try another service.</p>`}`;
    },
    async "My bookings"() {
      const list = await rpc("my_bookings"); await loadPics("photos", list.map(b => b.caretaker.photo));
      return html`<h1>My bookings</h1><p class="lead">Your caretaker’s phone number appears once they accept.</p><div class="grid">${list.map(b => html`<article class="card"><div class="who">${pic(b.caretaker.photo, b.caretaker.name)}<div><h2>${b.caretaker.name || "Account closed"}</h2>${chip(b.status)}</div></div>
        ${facts([["Service", `${b.service}${b.qty > 1 ? `, ${b.qty} ${b.unit}s` : ""}`], ["Pet", b.pet.name], ["When", when(b.start_at)], ["Amount", rs(b.amount)], ["Phone", tel(b.caretaker.phone)], ["Notes", b.notes]])}
        <div class="row">${["requested", "confirmed"].includes(b.status) ? html`<button class="btn ol" data-act="cancel" data-id="${b.id}">Cancel booking</button>` : ""}${b.status === "completed" ? b.reviewed ? html`<span class="mut">You reviewed this booking</span>` : html`<button class="btn" data-act="review" data-id="${b.id}" data-name="${b.caretaker.name}">Leave a review</button>` : ""}</div></article>`)}</div>${list.length ? "" : html`<p>No bookings yet. Choose a caretaker to make one.</p>`}`;
    },
    async "My pets"() {
      const list = await loadPets();
      return html`<h1>My pets</h1><p class="lead">A caretaker sees these details only during a confirmed booking.</p><button class="btn gr" data-act="pet">Add a pet</button><div class="sec pets">${list.map(p => html`<article class="card"><div class="who">${pic(p.photo_path, p.name, true)}<div><h2>${p.name}</h2><p class="mut">${about(p)}</p></div></div>
        ${facts([["Behaviour", p.behaviour], ["Care notes", p.care_notes]])}<div class="sec"><h3>Vaccines</h3>${vaccineTable(p.vaccinations, true)}</div><div class="row"><button class="btn" data-act="vaccine" data-id="${p.id}">Add vaccine</button><button class="btn ol" data-act="pet" data-id="${p.id}">Edit ${p.name}</button></div></article>`)}</div>`;
    },
    async "My details"() {
      const p = await loadMe();
      return html`<h1>My details</h1><form class="narrow" data-form="me" data-old="${p.photo_path || ""}"><div class="who sec">${pic(p.photo_path, p.full_name, true)}<label>Your photo<input type="file" name="photo" accept="image/*"></label></div><label>Name<input name="name" value="${p.full_name}" maxlength="80" required></label>${contactFields(p)}${ERR}<div class="row"><button class="btn">Save details</button></div></form>${idCard(p.id_documents)}`;
    }
  },
  acts: {
    book(d) {
      const s = services.find(x => x.id === service), mine = Object.values(pets).filter(p => !s.dogs_only || p.kind === "Dog");
      if (!mine.length) throw Error(s.dogs_only ? "Add a dog in My pets first." : "Add a pet in My pets first.");
      const t = new Date(Date.now() + 864e5); t.setHours(9, 0, 0, 0);
      openDialog(html`<form data-form="book" data-id="${d.id}"><h2>Book ${d.name}</h2><p class="mut">${s.name}, ${rs(s.price)} per ${s.unit}</p><label>Pet<select name="pet">${opts(mine.map(p => [p.id, p.name]))}</select></label><div class="two"><label>Start<input type="datetime-local" name="start" value="${new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 16)}" required></label><label>How many ${s.unit}s<input type="number" name="qty" value="1" min="1" max="30" required></label></div>
        <label>Notes for the caretaker<textarea name="notes" maxlength="500"></textarea></label>${ERR}<div class="row"><button class="btn gr">Send request</button>${CLOSE}</div></form>`);
    },
    async cancel(d) { await rpc("set_booking_status", { p_booking: d.id, p_status: "cancelled" }); await S.draw(); toast("Booking cancelled"); },
    review(d) { openDialog(html`<form data-form="review" data-id="${d.id}"><h2>Review ${d.name}</h2><label>Rating<select name="rating">${opts([["5", "5, excellent"], ["4", "4, good"], ["3", "3, okay"], ["2", "2, poor"], ["1", "1, bad"]])}</select></label><label>Comment<textarea name="comment" maxlength="500"></textarea></label>${ERR}<div class="row"><button class="btn gr">Send review</button>${CLOSE}</div></form>`); },
    pet(d) {
      const p = pets[d.id] || {};
      openDialog(html`<form data-form="pet" data-id="${d.id || ""}"><h2>${d.id ? `Edit ${p.name}` : "Add a pet"}</h2><label>Photo<input type="file" name="photo" accept="image/*"></label><div class="two"><label>Name<input name="name" value="${p.name}" maxlength="40" required></label><label>Kind<select name="kind">${opts(["Dog", "Cat"], p.kind)}</select></label><label>Breed<input name="breed" value="${p.breed}" maxlength="60"></label><label>Age in years<input type="number" name="age_years" value="${p.age_years}" min="0" max="40" step="0.1"></label></div>
        <label>Size<select name="size">${opts(["Small", "Medium", "Large"], p.size || "Medium")}</select></label><label>Behaviour<textarea name="behaviour" maxlength="500">${p.behaviour}</textarea></label><label>Food, medicine and care notes<textarea name="care_notes" maxlength="1000">${p.care_notes}</textarea></label>${ERR}<div class="row"><button class="btn">Save pet</button>${CLOSE}${d.id ? html`<button type="button" class="link" data-act="removePet" data-id="${d.id}">Remove ${p.name}</button>` : ""}</div></form>`);
    },
    removePet(d) { openDialog(html`<h2>Remove ${pets[d.id].name}?</h2><p>They will no longer appear in your pets. Past bookings stay.</p><div class="row"><button class="btn" data-act="removePetNow" data-id="${d.id}">Remove</button>${CLOSE}</div>`); },
    async removePetNow(d) { await q(sb.from("pets").update({ archived: true }).eq("id", d.id)); dlg.close(); await S.draw(); toast("Pet removed"); },
    vaccine(d) { openDialog(html`<form data-form="vaccine" data-id="${d.id}"><h2>Add a vaccine for ${pets[d.id].name}</h2><label>Vaccine<input name="vaccine" placeholder="Anti-rabies" maxlength="60" required></label><div class="two"><label>Date given<input type="date" name="given_on" max="${today()}" required></label><label>Next due<input type="date" name="due_on"></label></div><label>Photo or PDF of the record<input type="file" name="file" accept="image/*,application/pdf"></label>${ERR}<div class="row"><button class="btn">Save vaccine</button>${CLOSE}</div></form>`); },
    dropVaccine(d) { openDialog(html`<h2>Remove this vaccine record?</h2><p>The record and its file will be deleted.</p><div class="row"><button class="btn" data-act="dropVaccineNow" data-id="${d.id}" data-path="${d.path}">Delete record</button>${CLOSE}</div>`); },
    async dropVaccineNow(d) { await q(sb.from("vaccinations").delete().eq("id", d.id)); dropFile("vaccines", d.path); dlg.close(); await S.draw(); toast("Record deleted"); }
  },
  forms: {
    id: saveId,
    async book(f, d) { await rpc("create_booking", { p_caretaker: d.id, p_pet: f.get("pet"), p_service: service, p_start: new Date(f.get("start")).toISOString(), p_qty: +f.get("qty"), p_notes: f.get("notes") }); dlg.close(); await S.go("My bookings"); toast("Request sent"); },
    async review(f, d) { await rpc("add_review", { p_booking: d.id, p_rating: +f.get("rating"), p_comment: f.get("comment") }); dlg.close(); await S.draw(); toast("Review sent"); },
    async pet(f, d) {
      const { photo, ...v } = Object.fromEntries(f), path = await upload("photos", photo, 900); v.age_years = v.age_years === "" ? null : +v.age_years; if (path) v.photo_path = path;
      await q(d.id ? sb.from("pets").update(v).eq("id", d.id) : sb.from("pets").insert({ ...v, owner_id: user.id }));
      if (path && d.id) dropFile("photos", pets[d.id].photo_path); dlg.close(); await S.draw(); toast("Pet saved");
    },
    async vaccine(f, d) {
      if (f.get("due_on") && f.get("due_on") < f.get("given_on")) throw Error("The next due date must be after the date given.");
      const path = await upload("vaccines", f.get("file")); await q(sb.from("vaccinations").insert({ pet_id: d.id, vaccine: f.get("vaccine"), given_on: f.get("given_on"), due_on: f.get("due_on") || null, certificate_path: path })); dlg.close(); await S.draw(); toast("Vaccine saved");
    },
    async me(f, d) {
      const save = savePhone(f), path = await upload("photos", f.get("photo"), 900), v = { full_name: f.get("name").trim(), area: f.get("area").trim() }; if (path) v.photo_path = path;
      await q(sb.from("profiles").update(v).eq("id", user.id)); await save(); if (path) dropFile("photos", d.old); await S.draw(); toast("Details saved");
    }
  }
});
document.addEventListener("change", async e => { if (e.target.id === "svc") { service = e.target.value; await S.draw(); $("#svc")?.focus(); } });
