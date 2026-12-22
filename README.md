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
