const ACTIONS = { requested: [["confirmed", "Accept"], ["declined", "Decline"]], confirmed: [["in_progress", "Start"], ["cancelled", "Cancel"]], in_progress: [["completed", "Mark completed"]] };
site({
  title: "Caretaker", role: "caretaker",
  tabs: {
    "Bookings": S => {
      const p = DB.person(S.me), list = DB.data.bookings.filter(b => b.caretaker === S.me).sort((a, b) => b.start - a.start).map(DB.caretakerView);
      return html`<h1>Bookings</h1><p class="lead">Full dog and client details unlock when you accept, and lock again after the job.</p>${p.status !== "approved" ? html`<p class="lock">Your account is ${NAMES[p.status].toLowerCase()}. Clients cannot book you until the admin approves it.</p>` : ""}
        <div class="grid sec">${list.map(b => html`<article class="card"><div class="who">${img(b.live && b.pet.photo, b.pet.name)}<div><h2>${b.pet.name || (b.pet.breed ? `${b.pet.breed} ${b.pet.kind.toLowerCase()}` : b.pet.kind)}</h2>${chip(b.status)}</div></div>
          ${facts([["Service", bookingLine(b)], ["When", when(b.start)], ["Amount", rs(b.amount)], ["Client", b.client.name], ["Area", b.client.area], ["Size", b.pet.size]])}
          ${b.live ? html`<div class="sec"><h3>Contact</h3>${facts([["Phone", b.client.phone], ["Address", b.client.address], ["Notes", b.notes]])}</div>
            <div class="sec"><h3>About ${b.pet.name}</h3>${facts([["Breed", b.pet.breed], ["Age", b.pet.age && `${b.pet.age} years`], ["Behaviour", b.pet.behaviour], ["Care notes", b.pet.care]])}</div><div class="sec"><h3>Vaccines</h3>${vaccineTable(b.pet.vaccines)}</div>`
            : html`<p class="lock">${b.status === "requested" ? "Accept to see the dog’s profile, vaccines, address and phone number." : "Contact and pet details are locked."}</p>`}
          <div class="row">${(ACTIONS[b.status] || []).map(([s, l], i) => html`<button class="btn ${i ? "ol" : "gr"}" data-act="status" data-id="${b.id}" data-s="${s}">${l}</button>`)}</div></article>`)}</div>${list.length ? "" : html`<p>No bookings yet.</p>`}`;
    },
    "My profile": S => { const p = DB.person(S.me), locked = ["approved", "suspended"].includes(p.status); return html`<h1>My profile</h1><form class="narrow" data-form="me"><p class="row">Account ${chip(p.status)}</p><div class="who" style="margin-top:20px">${img(p.photo, p.name, true)}${locked ? html`<p class="mut">Name and photo are locked after approval, so clients always meet the person they booked.</p>` : html`<label>Change photo<input type="file" name="photo" accept="image/*"></label>`}</div>
      ${locked ? html`<p><b>${p.name}</b></p>` : html`<label>Name<input name="name" value="${p.name}" maxlength="80" required></label>`}
      <label>Area<input name="area" value="${p.area}" maxlength="80" required></label><label>Phone<input name="phone" value="${p.phone}" inputmode="numeric" required></label><label>Address<textarea name="address" maxlength="300" required>${p.address}</textarea></label>
      <label>About you<textarea name="bio" maxlength="600">${p.bio}</textarea></label><label>Years of experience<input type="number" name="years" value="${p.years}" min="0" max="60" required></label>
      <fieldset><legend>Services you offer</legend><div class="checks">${DB.services.map(s => html`<label><input type="checkbox" name="services" value="${s.id}" ${p.services.includes(s.id) ? "checked" : ""}>${s.name}</label>`)}</div></fieldset>
      <p class="err" role="alert"></p><div class="row"><button class="btn">Save profile</button></div></form>${idCard(p)}`; }
  },
  acts: { status(d, S) { DB.setStatus(d.id, d.s, "caretaker"); S.draw(); toast("Booking updated: " + NAMES[d.s].toLowerCase()); } },
  forms: {
    id: saveIdForm,
    async me(f, d, S) { const { photo, ...v } = Object.fromEntries(f), pic = await readPhoto(photo, 400); v.services = f.getAll("services"); v.years = +v.years; DB.savePerson(S.me, pic ? { ...v, photo: pic } : v); S.draw(); toast("Profile saved"); }
  }
});
