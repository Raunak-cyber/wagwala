let service = "walking";
const C = site({
  title: "Client", role: "client",
  tabs: {
    "Find a caretaker": () => {
      const list = DB.data.people.filter(p => p.status === "approved" && p.services.includes(service)), s = DB.service(service);
      return html`<h1>Find a caretaker</h1><form class="narrow"><label>Service<select id="svc">${opts(DB.services.map(x => [x.id, `${x.name}, ${rs(x.price)} per ${x.unit}`]), service)}</select></label></form>
        <div class="grid sec">${list.map(k => { const r = DB.rating(k.id); return html`<article class="card"><div class="who">${img(k.photo, k.name)}<div><h2>${k.name}</h2><p class="mut">${k.area}</p></div></div>
          <p><span class="chip ok">ID verified</span> <span class="chip">${r ? `${r.avg} out of 5 (${r.n})` : "New"}</span></p><p class="row">${k.bio}</p><p class="mut">${k.years} years’ experience</p>
          <div class="row"><button class="btn" data-act="book" data-id="${k.id}">Book ${s.name.toLowerCase()}</button></div></article>`; })}</div>${list.length ? "" : html`<p>No approved caretaker offers this yet.</p>`}`;
    },
    "My bookings": S => {
      const list = DB.data.bookings.filter(b => b.client === S.me).sort((a, b) => b.start - a.start);
      return html`<h1>My bookings</h1><p class="lead">Your caretaker’s phone number appears once they accept.</p><div class="grid">${list.map(b => { const k = DB.person(b.caretaker), on = DB.live(b); return html`<article class="card">
        <div class="who">${img(k.photo, k.name)}<div><h2>${k.name}</h2>${chip(b.status)}</div></div>
        ${facts([["Service", bookingLine(b)], ["Pet", DB.pet(b.pet).name], ["When", when(b.start)], ["Amount", rs(b.amount)], ["Phone", on && k.phone]])}
        ${b.status === "requested" ? html`<p class="lock">Phone number is hidden until ${k.name} accepts.</p>` : ""}
        <div class="row">${["requested", "confirmed"].includes(b.status) ? html`<button class="btn ol" data-act="cancel" data-id="${b.id}">Cancel booking</button>` : ""}
        ${b.status === "completed" ? b.rating ? html`<span class="mut">You rated this ${b.rating} out of 5</span>` : [5, 4, 3, 2, 1].map(n => html`<button class="btn ol" data-act="rate" data-id="${b.id}" data-n="${n}" aria-label="Rate ${n} out of 5">${n}</button>`) : ""}</div></article>`; })}</div>${list.length ? "" : html`<p>No bookings yet. Choose a caretaker to make one.</p>`}`;
    },
    "My pets": S => html`<h1>My pets</h1><p class="lead">A caretaker sees these details only during a confirmed booking.</p><button class="btn gr" data-act="pet">Add a pet</button>
      <div class="sec">${DB.data.pets.filter(p => p.owner === S.me).map(p => html`<article class="card" style="margin-bottom:16px"><div class="who">${img(p.photo, p.name, true)}<div><h2>${p.name}</h2><p class="mut">${[p.breed, p.kind, p.age && `${p.age} years`, p.size].filter(Boolean).join(", ")}</p></div></div>
      ${facts([["Behaviour", p.behaviour], ["Care notes", p.care]])}<div class="sec"><h3>Vaccines</h3>${vaccineTable(DB.petVax(p.id))}</div>
      <div class="row"><button class="btn" data-act="vaccine" data-id="${p.id}">Add vaccine</button><button class="btn ol" data-act="pet" data-id="${p.id}">Edit ${p.name}</button></div></article>`)}</div>`,
    "My details": S => { const p = DB.person(S.me); return html`<h1>My details</h1><form class="narrow" data-form="me"><div class="who" style="margin-top:20px">${img(p.photo, p.name, true)}<label>Change photo<input type="file" name="photo" accept="image/*"></label></div>
      <label>Name<input name="name" value="${p.name}" maxlength="80" required></label><label>Area<input name="area" value="${p.area}" maxlength="80" required></label><label>Phone<input name="phone" value="${p.phone}" inputmode="numeric" required></label>
      <label>Address<textarea name="address" maxlength="300" required>${p.address}</textarea></label><p class="err" role="alert"></p><div class="row"><button class="btn">Save details</button></div></form>${idCard(p)}`; }
  },
  acts: {
    book(d, S) {
      const k = DB.person(d.id), s = DB.service(service), pets = DB.data.pets.filter(p => p.owner === S.me), t = new Date(Date.now() + 864e5); t.setHours(9, 0, 0, 0);
      const local = new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
      openDialog(html`<form data-form="book" data-id="${k.id}"><h2>Book ${k.name}</h2><p class="mut">${s.name}, ${rs(s.price)} per ${s.unit}</p>
        <label>Pet<select name="pet" required>${opts(pets.map(p => [p.id, p.name]))}</select></label><div class="two"><label>Start<input type="datetime-local" name="start" value="${local}" required></label>
        <label>How many ${s.unit}s<input type="number" name="qty" value="1" min="1" max="30" required></label></div><label>Notes for the caretaker<textarea name="notes" maxlength="500"></textarea></label>
        <p class="err" role="alert"></p><div class="row"><button class="btn gr">Send request</button><button type="button" class="btn ol" data-act="close">Close</button></div></form>`);
    },
    cancel(d, S) { DB.setStatus(d.id, "cancelled", "client"); S.draw(); toast("Booking cancelled"); },
    rate(d, S) { DB.rate(d.id, d.n); S.draw(); toast("Rating saved"); },
    pet(d) {
      const p = d.id ? DB.pet(d.id) : {};
      openDialog(html`<form data-form="pet" data-id="${d.id || ""}"><h2>${d.id ? `Edit ${p.name}` : "Add a pet"}</h2><label>Photo<input type="file" name="photo" accept="image/*"></label>
        <div class="two"><label>Name<input name="name" value="${p.name}" maxlength="40" required></label><label>Kind<select name="kind">${opts(["Dog", "Cat"], p.kind)}</select></label>
        <label>Breed<input name="breed" value="${p.breed}" maxlength="60"></label><label>Age in years<input type="number" name="age" value="${p.age}" min="0" max="40" step="0.1"></label></div>
        <label>Size<select name="size">${opts(["Small", "Medium", "Large"], p.size || "Medium")}</select></label><label>Behaviour<textarea name="behaviour" maxlength="500">${p.behaviour}</textarea></label>
        <label>Food, medicine and care notes<textarea name="care" maxlength="1000">${p.care}</textarea></label><p class="err" role="alert"></p><div class="row"><button class="btn">Save pet</button><button type="button" class="btn ol" data-act="close">Close</button></div></form>`);
    },
    vaccine(d) {
      openDialog(html`<form data-form="vaccine" data-id="${d.id}"><h2>Add a vaccine for ${DB.pet(d.id).name}</h2><label>Vaccine<input name="name" placeholder="Anti-rabies" maxlength="60" required></label>
        <div class="two"><label>Date given<input type="date" name="given" max="${DB.today()}" required></label><label>Next due<input type="date" name="due"></label></div>
        <label>Photo of the record<input type="file" name="file" accept="image/*"></label><p class="err" role="alert"></p><div class="row"><button class="btn">Save vaccine</button><button type="button" class="btn ol" data-act="close">Close</button></div></form>`);
    }
  },
  forms: {
    id: saveIdForm,
    book(f, d, S) { DB.book(S.me, { ...Object.fromEntries(f), caretaker: d.id, service }); dlg.close(); S.go("My bookings"); toast("Request sent"); },
    async pet(f, d, S) { const { photo, ...v } = Object.fromEntries(f), pic = await readPhoto(photo, 400); v.age = v.age === "" ? "" : +v.age; DB.savePet(S.me, d.id, pic ? { ...v, photo: pic } : v); dlg.close(); S.draw(); toast("Pet saved"); },
    async vaccine(f, d, S) { const v = Object.fromEntries(f); DB.addVaccine({ ...v, pet: d.id, file: await readPhoto(v.file, 1000) }); dlg.close(); S.draw(); toast("Vaccine saved"); },
    async me(f, d, S) { const { photo, ...v } = Object.fromEntries(f), pic = await readPhoto(photo, 400); DB.savePerson(S.me, pic ? { ...v, photo: pic } : v); S.draw(); toast("Details saved"); }
  }
});
document.addEventListener("change", e => { if (e.target.id === "svc") { service = e.target.value; C.draw(); $("#svc").focus(); } });
