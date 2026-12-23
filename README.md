# Wagwala pet care

One-page website for a home pet care service in Dwarka, New Delhi: services and prices, a booking form, and UPI payment by QR code.

## Run it

Open `index.html` in a browser. There is no build step. To host it, upload `index.html` to the site's root folder (`public_html` on Hostinger).

## Change it

The settings are in the script at the bottom of `index.html`:

- `WHATSAPP`: number that receives bookings, with country code and digits only. Empty means bookings are not sent.
- `S`: the list of services, with prices in rupees.
- `UPI`: the UPI ID used by the copy button and the "Open UPI app" link. The QR image and the ID shown on the page are separate, so change all three together.

## Before launch

- Bookings are not saved or sent anywhere yet.
- Prices are samples until the final rate card is set.
- Payments are not verified by the site. Match each UPI reference by hand.

## Booking demo

`demo/` is an example of a full booking system: a client site, a caretaker site and an admin panel sharing one set of data. It is not a live service. Everything in it is made up.

Open `demo/index.html` in a browser. There is nothing to install. Use separate tabs for the three sites.

Try this:

1. Client site: choose Asha, book Meera for dog walking.
2. Caretaker site: as Meera, accept the request. The dog's profile, vaccines, address and phone unlock.
3. Admin panel: open Tara, open her ID, mark it verified, then approve her. The activity log records each step.

What the demo does not do:

- There is no login. Anyone can switch between people.
- Data stays in one browser (localStorage) and is not protected. Do not enter real IDs or personal details.
- There are no payments, messages or notifications.

`demo/schema.sql` shows how a real version would protect the data in Supabase: Row Level Security, private file storage, two-step admin login and logged ID access. The demo pages do not use it.
