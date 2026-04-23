# Merchant Activation Prototype

State-driven onboarding pilot for merchant activation with a merchant-facing task flow and an internal visibility dashboard.

## Stack

- Node.js
- Express
- Vanilla JavaScript
- Tailwind CSS via CDN
- JSON file persistence

## Project Structure

```text
/Users/joshuaodaga/Desktop/merchant
├── Merchant_Activation_Strategy_Presentation.pdf
├── public/
│   ├── index.html
│   ├── admin.html
│   └── script.js
├── data.json
├── package.json
├── server.js
└── README.md
```

## Prerequisites

- Node.js 18+ recommended
- npm

## Setup

```bash
cd /Users/joshuaodaga/Desktop/merchant
npm install
```

## Run

Start the server:

```bash
npm start
```

For development with auto-reload:

```bash
npm run dev
```

## Open the App

Once the server is running, open:

- Merchant dashboard: [http://127.0.0.1:3000/](http://127.0.0.1:3000/)
- Admin visibility dashboard: [http://127.0.0.1:3000/admin.html](http://127.0.0.1:3000/admin.html)

## Product Delivery Presentation

The Product delivery presentation for this prototype is stored in the project root:

- [Merchant_Activation_Strategy_Presentation.pdf](./Merchant_Activation_Strategy_Presentation.pdf)

## Demo Data

The prototype ships with seeded merchants in `data.json`:

- `merchant-a`: 0% complete
- `merchant-b`: 66% complete and blocked on identity verification
- `merchant-c`: 100% complete

## Available API Endpoints

- `GET /api/merchant/:id`
- `PATCH /api/merchant/:id/task/:taskId`
- `POST /api/alerts/stuck`
- `GET /api/admin/visibility`

## Notes

- Task state uses status strings: `PENDING`, `IN_PROGRESS`, `COMPLETED`, `FAILED`
- The merchant UI performs optimistic updates and rolls back on API failure
- "Get Help" sends stuck telemetry including attempt count and route history
- Admin visibility reads from the same shared JSON store, so changes appear after refresh
