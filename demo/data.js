// Pretend backend. All data is invented and stays in this browser (localStorage).
// The privacy rules here only imitate schema.sql: a real site must enforce them in the database.
const DB = (() => {
  const KEY = "wagwala-demo-v1", H = 36e5, D = 24 * H;
  const svg = s => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${s}</svg>`);
  const face = (bg, skin, hair, top) => svg(`viewBox="0 0 100 100"><rect width="100" height="100" fill="${bg}"/><path d="M12 100c2-24 18-32 38-32s36 8 38 32z" fill="${top}"/><rect x="42" y="56" width="16" height="18" rx="8" fill="${skin}"/><circle cx="50" cy="42" r="21" fill="${skin}"/><path d="M28 42c-2-20 10-27 23-27s23 8 21 26c-6-3-9-8-11-13-8 6-22 6-33 14z" fill="${hair}"/><circle cx="43" cy="45" r="2.4"/><circle cx="58" cy="45" r="2.4"/><path d="M44 53q6 5 12 0" fill="none" stroke="#0b110d" stroke-width="2" stroke-linecap="round"/>`);
  const dog = (bg, fur, ear) => svg(`viewBox="0 0 100 100"><rect width="100" height="100" fill="${bg}"/><ellipse cx="50" cy="54" rx="28" ry="30" fill="${fur}"/><ellipse cx="21" cy="50" rx="10" ry="23" fill="${ear}"/><ellipse cx="79" cy="50" rx="10" ry="23" fill="${ear}"/><ellipse cx="50" cy="66" rx="15" ry="12" fill="#fff"/><circle cx="39" cy="46" r="3.6"/><circle cx="61" cy="46" r="3.6"/><ellipse cx="50" cy="60" rx="6" ry="4.4"/><path d="M42 69q8 7 16 0" fill="none" stroke="#0b110d" stroke-width="2.4" stroke-linecap="round"/>`);
  const doc = (title, a, b) => svg(`viewBox="0 0 480 300" font-family="sans-serif"><rect width="480" height="300" fill="#f4f8f5"/><rect width="480" height="56" fill="#0b110d"/><text x="24" y="37" fill="#fff" font-size="22" font-weight="700">${title}</text><rect x="24" y="82" width="110" height="130" rx="8" fill="#d5ddd8"/><text x="158" y="112" font-size="20" font-weight="700">${a}</text><text x="158" y="144" font-size="17">${b}</text><text x="240" y="262" text-anchor="middle" font-size="34" font-weight="700" fill="#a3231b">SAMPLE, NOT A REAL DOCUMENT</text>`);
  const day = n => { const d = new Date(Date.now() + n * D); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"); };
  const at = (n, h) => { const d = new Date(Date.now() + n * D); d.setHours(h, 0, 0, 0); return d.getTime(); };

  const services = [["grooming", "Home grooming", 999, "visit", 2], ["walking", "Dog walking", 199, "walk", .75, 1], ["sitting", "Home sitting", 349, "visit", 2],
    ["boarding", "Overnight boarding", 899, "night", 24], ["training", "Basic training", 699, "session", 1], ["vet", "Vet trip", 499, "trip", 3]]
    .map(([id, name, price, unit, hours, dogsOnly]) => ({ id, name, price, unit, hours, dogsOnly: !!dogsOnly }));

  const seed = () => {
    const P = (id, role, name, area, phone, address, photo, idType, idStatus, more = {}) =>
      ({ id, role, name, area, phone, address, photo, doc: idType && { type: idType, status: idStatus, file: doc(idType, name, "ID no. XXXX-SAMPLE") }, ...more });
    return {
      people: [
        P("c1", "client", "Asha Example", "Dwarka Sector 10", "9000000001", "Flat 12, Sample Apartments, Sector 10", face("#d8f7e4", "#c98f66", "#20150f", "#07713a"), "Voter ID", "verified"),
        P("c2", "client", "Rohan Example", "Dwarka Sector 6", "9000000002", "House 4, Demo Lane, Sector 6", face("#e9eeeb", "#b97f57", "#111", "#0b110d"), "Driving licence", "pending"),
        P("k1", "caretaker", "Meera Sample", "Dwarka Sector 12", "9000000011", "Demo Residency, Sector 12", face("#1fc765", "#c98f66", "#2a1a12", "#0b110d"), "Driving licence", "verified", { bio: "Calm with nervous dogs. Happy to do early morning walks.", years: 5, services: ["walking", "sitting", "boarding"], status: "approved" }),
        P("k2", "caretaker", "Kabir Sample", "Dwarka Sector 7", "9000000012", "Test Enclave, Sector 7", face("#d8f7e4", "#a86f49", "#111", "#1fc765"), "PAN card", "verified", { bio: "Groomer and trainer. Brings all equipment.", years: 8, services: ["grooming", "training", "vet", "walking"], status: "approved" }),
        P("k3", "caretaker", "Tara Sample", "Dwarka Sector 19", "9000000013", "Mock Towers, Sector 19", face("#e9eeeb", "#d6a27a", "#4a2a18", "#07713a"), "Voter ID", "pending", { bio: "Grew up with three rescue dogs.", years: 2, services: ["walking", "sitting"], status: "pending" })],
      pets: [
        { id: "p1", owner: "c1", name: "Bruno", kind: "Dog", breed: "Labrador", age: 4, size: "Large", behaviour: "Friendly. Pulls on the lead near other dogs.", care: "Two meals a day. No chicken.", photo: dog("#d8f7e4", "#e0b26a", "#b98439") },
        { id: "p2", owner: "c2", name: "Coco", kind: "Dog", breed: "Indie", age: 2, size: "Medium", behaviour: "Shy with strangers. Let her come to you.", care: "Scared of loud noise. Keep the lead short.", photo: dog("#1fc765", "#8a5a3b", "#5d3a24") }],
      vaccines: [
        { id: "v1", pet: "p1", name: "Anti-rabies", given: day(-120), due: day(245), file: doc("Vaccination record", "Bruno, Anti-rabies", "Given " + day(-120)) },
        { id: "v2", pet: "p1", name: "DHPPi", given: day(-380), due: day(-15), file: null },
        { id: "v3", pet: "p2", name: "Anti-rabies", given: day(-60), due: day(305), file: doc("Vaccination record", "Coco, Anti-rabies", "Given " + day(-60)) }],
      bookings: [
        { id: "b1", client: "c1", caretaker: "k1", pet: "p1", service: "walking", qty: 1, start: at(1, 7), end: at(1, 7) + .75 * H, amount: 199, notes: "Please use the back gate.", status: "confirmed" },
        { id: "b2", client: "c2", caretaker: "k1", pet: "p2", service: "sitting", qty: 1, start: at(2, 15), end: at(2, 17), amount: 349, notes: "Her toys are in the blue box.", status: "requested" },
        { id: "b3", client: "c1", caretaker: "k2", pet: "p1", service: "grooming", qty: 1, start: at(-9, 11), end: at(-9, 13), amount: 999, notes: "", status: "completed", rating: 5 }],
      log: []
    };
  };

  let data;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { throw Error("This browser could not save that. Try a smaller file, or reset the sample data."); } };
  const load = () => { try { data = JSON.parse(localStorage.getItem(KEY)); } catch {} if (!data?.people) { data = seed(); try { save(); } catch {} } };
  load();
  const by = (t, id) => data[t].find(x => x.id === id);
  const uid = () => Math.random().toString(36).slice(2, 10);
  // Change a fresh copy, and undo it if saving fails.
  const change = fn => { load(); const before = JSON.stringify(data); try { const r = fn(); save(); return r; } catch (e) { data = JSON.parse(before); throw e; } };
  const need = (ok, msg) => { if (!ok) throw Error(msg); };
  const log = (action, who) => data.log.unshift({ at: Date.now(), action, who });
  const petVax = id => data.vaccines.filter(v => v.pet === id).sort((a, b) => b.given.localeCompare(a.given));

  // THE privacy rule: details are shared only while a booking is live.
  const live = b => ["confirmed", "in_progress"].includes(b.status) && Date.now() < b.end + 2 * D && by("people", b.caretaker).status === "approved";
  const overlaps = (k, s, e, skip) => data.bookings.some(b => b.id !== skip && b.caretaker === k && ["confirmed", "in_progress"].includes(b.status) && b.start < e && s < b.end);
  const next = { caretaker: { requested: ["confirmed", "declined"], confirmed: ["in_progress", "cancelled"], in_progress: ["completed"] }, client: { requested: ["cancelled"], confirmed: ["cancelled"] }, admin: { requested: ["cancelled"], confirmed: ["cancelled"], in_progress: ["cancelled"] } };

  return {
    KEY, services, load, live, uid, petVax, today: () => day(0),
    get data() { return data; },
    reset() { data = seed(); save(); },
    person: id => by("people", id), pet: id => by("pets", id), service: id => services.find(s => s.id === id),
    rating(k) { const r = data.bookings.filter(b => b.caretaker === k && b.rating).map(b => b.rating); return r.length ? { avg: (r.reduce((a, b) => a + b) / r.length).toFixed(1), n: r.length } : null; },
    // What a caretaker is allowed to receive about one booking.
    caretakerView(b) {
      const c = by("people", b.client), p = by("pets", b.pet), on = live(b), done = b.status === "completed";
      return { ...b, live: on, notes: on ? b.notes : "",
        client: on ? { name: c.name, area: c.area, photo: c.photo, phone: c.phone, address: c.address } : { name: done ? c.name : null, area: c.area },
        pet: on ? { ...p, vaccines: petVax(p.id) } : b.status === "requested" ? { kind: p.kind, breed: p.breed, size: p.size } : { kind: p.kind, name: done ? p.name : null } };
    },
    book: (client, f) => change(() => {
      const s = services.find(x => x.id === f.service), k = by("people", f.caretaker), p = by("pets", f.pet), c = by("people", client), start = new Date(f.start).getTime(), qty = +f.qty;
      need(c.phone && c.address, "Add your phone number and address in My details first.");
      need(p?.owner === client, "Add a pet first.");
      need(k.status === "approved" && k.services.includes(s.id), "That caretaker is not available for this service.");
      need(!s.dogsOnly || p.kind === "Dog", "This service is for dogs only.");
      need(Number.isInteger(qty) && qty >= 1 && qty <= 30, "Choose a quantity from 1 to 30.");
      need(start > Date.now() && start < Date.now() + 90 * D, "Choose a time within the next 90 days.");
      const end = start + s.hours * qty * H;
      need(!overlaps(k.id, start, end), "This caretaker is already booked at that time.");
      data.bookings.push({ id: uid(), client, caretaker: k.id, pet: p.id, service: s.id, qty, start, end, amount: s.price * qty, notes: f.notes, status: "requested" });
    }),
    setStatus: (id, status, as) => change(() => {
      const b = by("bookings", id);
      need(next[as][b.status]?.includes(status), "This booking has already changed. Check its latest status.");
      if (as === "caretaker") need(by("people", b.caretaker).status === "approved", "Your account is not approved.");
      if (status === "confirmed") { need(b.start > Date.now(), "This request has expired."); need(!overlaps(b.caretaker, b.start, b.end, b.id), "You already have a confirmed booking at that time."); }
      b.status = status; if (as === "admin") log("Cancelled a booking", by("people", b.client).name);
    }),
    rate: (id, n) => change(() => { by("bookings", id).rating = +n; }),
    savePerson: (id, f) => change(() => {
      const p = by("people", id);
      if ("phone" in f) need(/^[6-9]\d{9}$/.test(f.phone), "Enter a 10-digit Indian mobile number.");
      if (p.role === "caretaker" && ["approved", "suspended"].includes(p.status)) { delete f.name; delete f.photo; }
      Object.assign(p, f);
    }),
    saveId: (id, type, file) => change(() => { const p = by("people", id); need(p.doc?.status !== "verified", "Your ID is already verified."); p.doc = { type, status: "pending", file }; }),
    savePet: (owner, id, f) => change(() => { if (id) Object.assign(by("pets", id), f); else data.pets.push({ id: uid(), owner, photo: dog("#e9eeeb", "#cfd8d2", "#9aa8a0"), ...f }); }),
    addVaccine: f => change(() => { need(!f.due || f.due >= f.given, "The next due date must be after the date given."); data.vaccines.push({ id: uid(), ...f }); }),
    // Admin: opening an ID always leaves a line in the activity log.
    openId: id => change(() => { const p = by("people", id); need(p.doc?.file, "There is no ID file."); log("Opened ID file", p.name); return p.doc; }),
    reviewId: (id, status) => change(() => { const p = by("people", id); p.doc.status = status; log("Marked ID " + status, p.name); }),
    deleteId: id => change(() => { const p = by("people", id); p.doc.file = null; log("Deleted ID file", p.name); }),
    setCaretaker: (id, status) => change(() => { const p = by("people", id); need(status !== "approved" || p.doc?.status === "verified", "Verify this caretaker’s ID before approving."); p.status = status; log("Set caretaker to " + status, p.name); })
  };
})();
