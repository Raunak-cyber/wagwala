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

## The real app

`app/` holds three sites that share one Supabase database, so they work across different phones:

- `app/client/`: sign up, add pets and vaccines, book a caretaker
- `app/caretaker/`: sign up, upload ID, accept bookings
- `app/admin/`: see everyone's details, check IDs, approve caretakers

One email is one kind of account. To try both sides, use two emails.

### Set it up

1. Create a free project at supabase.com. Pick a region close to your users, such as Mumbai.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and press **Run**. Use a new project, and run it once.
3. For testing only: under **Authentication > Sign In / Providers > Email**, turn off **Confirm email**. Until you add your own email service, Supabase sends emails only to members of your Supabase team.
4. Under **Authentication > URL Configuration**, set the Site URL to your website address and add `https://YOUR-SITE/app/**` to the redirect URLs.
5. Open the project's **Connect** dialog. Copy the project URL and the **publishable** key into `app/config.js`. Never put a secret or `service_role` key in this repo.
6. Upload the site (Vercel or Hostinger).

### Make yourself admin

1. In Supabase, go to **Authentication > Users > Add user** and create a login with a strong password. Do this after step 2 above.
2. In the SQL Editor, run this with your email. It should return one row:

   ```sql
   insert into public.admins (id)
   select id from auth.users where email = 'you@example.com'
   returning id;
   ```

3. Open `app/admin/` and log in. Scan the QR code with an authenticator app. You need a code from it at every login.

Lost the phone with the authenticator? Delete that user in Supabase, then repeat these steps.

### Before real customers

- Connect your own email service (SMTP) in Supabase and turn **Confirm email** back on.
- Set real prices in the `services` table. The current ones are samples, including Haircut at ₹20.
- Add a privacy policy. The app stores IDs, addresses and phone numbers, so India's data protection law applies. Ask a lawyer.
- Delete ID files after checking them. The admin panel keeps the result.
- Set up database backups.
- Payments are not connected, and there are no SMS, WhatsApp or push alerts. Open pages refresh about every 10 seconds.
- The booking form on the homepage is separate and still does not save bookings.
