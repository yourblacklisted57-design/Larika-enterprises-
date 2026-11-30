# Larika Enterprises online store

A starter full-stack ecommerce website with a public storefront, shopping cart, Cash on Delivery order placement, and password-protected admin panel.

## Run on a computer

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env`.
3. Change `ADMIN_PASSWORD` and `SESSION_SECRET` in `.env` to private, strong values.
4. In this folder run `npm install`.
5. Run `npm start`.
6. Open `http://localhost:3000`; admin panel is `http://localhost:3000/admin.html`.

## Admin features

- Login with the credentials in `.env`.
- Add products and upload product photos (JPG, PNG, WEBP, max 4 MB).
- Remove products from the public catalogue.
- View orders and update their status.

## Important before going public

- Change the sample admin password and session secret. Never share `.env`.
- Use HTTPS and a host with persistent disk storage; this app stores orders/products in `store.db` and uploaded images in `public/uploads`.
- Set `NODE_ENV=production` when deployed. Configure a persistent session store for a multi-instance/high-traffic deployment.
- Add your real business phone, address, shipping/return policy, privacy policy and customer support details before launch.
- This version supports Cash on Delivery; online card/UPI payment gateway is not connected.
- Sample product images are illustrative placeholders and can be replaced in the admin panel.
- Test an order before accepting real customer orders. Back up `store.db` and uploads regularly.
