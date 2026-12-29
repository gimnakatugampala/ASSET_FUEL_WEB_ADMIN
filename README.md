# Asset Fuel admin web app

A web app for admins and the office that fits any screen, from a phone to a wide desktop monitor. It has four tabs, **Live**, **Alerts**, **ERP** and **Setup**, and follows Figma group C (Admin phone), group F (Setup · QR labels) and the Pilot frames. It talks to the server only through `/api/v1`.

The server (backend) is the same one the tablets use. It lives in the main Asset Fuel repository, [gimnakatugampala/ASSET_FUEL](https://github.com/gimnakatugampala/ASSET_FUEL), in its `server/` folder. This repository holds only the admin web app. It moved here from `admin-web/` in that repository on 9 Dec 2026, with its history.

## Run it on a PC

```powershell
npm install
npm run dev          # http://localhost:5173, API calls go to the server on http://localhost:8080
```

Start the server first (see `server/README.md` in the ASSET_FUEL repository). When the server runs on another machine, create `.env.local` with:

```
VITE_API_BASE=https://fuel.yourcompany.lk
```

Add this web app's address to the server's `ASSET_FUEL_CORS_ORIGINS`.

## Build for production

```powershell
npm run build        # type check and build into dist/
```

`dist/` is static files. You can serve it in either of two ways:

- From the same HTTPS address as the server. Send `/api` to the server and everything else to `dist/index.html`. With this option no CORS setting is needed.
- From any static host, with `VITE_API_BASE` set at build time.

On phones, "Add to Home screen" installs it like an app.

## Screen sizes

The same pages adapt to the screen. All the layout rules are in `src/styles.css`.

| Width | Navigation | Content |
|---|---|---|
| Phone, under 768 px | Green header and bottom tabs | One column. Wide tables scroll sideways |
| Tablet and small laptop, 768 to 1199 px | Icon rail on the left | Lists in one or two columns |
| Laptop and desktop, 1200 px and up | Full side bar with Setup shortcuts and the signed-in user | Lists in two or three columns. Entry details in two columns. Forms in one narrow column |

Each page picks its layout with `<Screen layout="grid" | "form" | "detail" | "wide">`. On a `grid` page, list rows (and anything with the `cell` class) flow into columns, and every other element spans the full width. The Inter font is bundled with the app, so it also looks right without internet.

## What each role sees

- **Admin**: everything, including approvals, setup, alert rules and QR labels.
- **Office**: everything as read-only. Office accounts can also link BC document numbers to slips and export to Excel.

## Screens

| Tab | Screens |
|---|---|
| Live | Today's litres and stock, review banner, latest entries. Entry detail with the receipt photo. Vehicle or machine history |
| Alerts | Needs review and Done. Stock count approval or recount. Correction or receipt difference. Close an alert with a note |
| ERP | BC link status, Read BC now, Awaiting, Posted, and In BC but not in app. Link a BC document number. Link a BC entry to a slip. Excel export |
| Setup | Vehicles and machines (filters, on/off, add, edit). Excel import. QR label sheets. Stores and tablet setup codes. People and PINs. Outside stations. Locations. Reports. Alert rules. Dynamics link: server, sign-in, test, purchase orders and draft entries (admin only). Your account |
