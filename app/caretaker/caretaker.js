const ACTIONS = { requested: [["confirmed", "Accept"], ["declined", "Decline"]], confirmed: [["in_progress", "Start"], ["cancelled", "Cancel"]], in_progress: [["completed", "Mark completed"]] };
site({
  live: ["Bookings"],
  tabs: {
    async "Bookings"() {
      const [me, list] = await Promise.all([loadMe(), rpc("my_bookings")]), c = me.caretakers;
      await loadPics("photos", list.flatMap(b => b.live ? [b.pet.photo_path] : []));
      const todo = [!me.photo_path && "Add a clear photo of yourself.", !me.private_details.phone && "Add your phone and address.", !c.services.length && "Choose the services you offer.", !me.id_documents && "Upload an ID.", me.id_documents?.status === "rejected" && "Your ID was not accepted. Upload it again."].filter(Boolean);
      return html`<h1>Bookings</h1><p class="lead">Full pet and client details unlock when you accept, and lock again after the job.</p>
        ${c.status !== "approved" ? html`<div class="todo"><b>${c.status === "pending" ? "Clients cannot book you until Wagwala approves your account." : `Your account is ${NAMES[c.status].toLowerCase()}. Contact Wagwala.`}</b>${c.status === "pending" ? todo.length ? html`<ul>${todo.map(t => html`<li>${t}</li>`)}</ul><div class="row"><button class="btn" data-tab="My profile">Complete my profile</button></div>` : html`<p>Your profile is complete and waiting to be checked.</p>` : ""}</div>` : ""}
        <div class="grid">${list.map(b => html`<article class="card"><div class="who">${pic(b.live && b.pet.photo_path, b.pet.name)}<div><h2>${b.pet.name || (b.pet.breed ? `${b.pet.breed} ${b.pet.kind.toLowerCase()}` : b.pet.kind)}</h2>${chip(b.status)}</div></div>
          ${facts([["Service", `${b.service}${b.qty > 1 ? `, ${b.qty} ${b.unit}s` : ""}`], ["When", when(b.start_at)], ["Until", when(b.end_at)], ["Amount", rs(b.amount)], ["Client", b.client.name], ["Area", b.client.area], ["Size", b.pet.size]])}
          ${b.live ? html`<div class="sec"><h3>Contact</h3>${facts([["Phone", tel(b.client.phone)], ["Address", b.client.address], ["Notes", b.notes]])}</div><div class="sec"><h3>About ${b.pet.name}</h3>${facts([["Breed", b.pet.breed], ["Age", b.pet.age_years != null && `${b.pet.age_years} years`], ["Behaviour", b.pet.behaviour], ["Care notes", b.pet.care_notes]])}</div><div class="sec"><h3>Vaccines</h3>${vaccineTable(b.pet.vaccinations)}</div>`
          : html`<p class="lock">${b.status === "requested" ? "Accept to see the pet’s profile, vaccines, address and phone number." : "Contact and pet details are locked."}</p>`}
          <div class="row">${(ACTIONS[b.status] || []).map(([s, l], i) => html`<button class="btn ${i ? "ol" : "gr"}" data-act="status" data-id="${b.id}" data-s="${s}">${l}</button>`)}</div></article>`)}</div>${list.length ? "" : html`<p>No bookings yet. New requests appear here on their own.</p>`}`;
    },
    async "My profile"() {
      const [p, services] = await Promise.all([loadMe(), q(sb.from("services").select("id,name").eq("active", true).order("sort"))]), c = p.caretakers, locked = ["approved", "suspended"].includes(c.status);
      return html`<h1>My profile</h1><form class="narrow" data-form="me" data-old="${p.photo_path || ""}"><p class="row">Account ${chip(c.status)}</p><div class="who sec">${pic(p.photo_path, p.full_name, true)}${locked ? html`<div><h2>${p.full_name}</h2><p class="mut">Name and photo are locked after approval, so clients always meet the person they booked.</p></div>` : html`<label>Clear photo of your face<input type="file" name="photo" accept="image/*"></label>`}</div>
        ${locked ? "" : html`<label>Name<input name="name" value="${p.full_name}" maxlength="80" required></label>`}${contactFields(p)}<label>About you<textarea name="bio" maxlength="600">${c.bio}</textarea></label><label>Years of experience<input type="number" name="years" value="${c.experience_years}" min="0" max="60" required></label>
        <fieldset><legend>Services you offer</legend><div class="checks">${services.map(s => html`<label><input type="checkbox" name="services" value="${s.id}" ${c.services.includes(s.id) ? "checked" : ""}>${s.name}</label>`)}</div></fieldset>${ERR}<div class="row"><button class="btn">Save profile</button></div></form>${idCard(p.id_documents)}`;
    }
  },
  acts: { async status(d) { await rpc("set_booking_status", { p_booking: d.id, p_status: d.s }); await S.draw(); toast("Booking updated: " + NAMES[d.s].toLowerCase()); } },
  forms: {
    id: saveId,
    async me(f, d) {
      const save = savePhone(f), path = await upload("photos", f.get("photo"), 900), v = { area: f.get("area").trim() }; if (f.has("name")) v.full_name = f.get("name").trim(); if (path) v.photo_path = path;
      await q(sb.from("profiles").update(v).eq("id", user.id)); await save();
      await q(sb.from("caretakers").update({ bio: f.get("bio").trim(), experience_years: +f.get("years"), services: f.getAll("services") }).eq("id", user.id));
      if (path) dropFile("photos", d.old); await S.draw(); toast("Profile saved");
    }
  }
});
