# HomeCare — Home Service Booking System

A complete full-stack **Home Service Booking System** with **Customer**, **Service Provider**, and **Admin** roles, built with **Node.js + Express**, **SQLite (`node:sqlite`)**, and a responsive **HTML / CSS / Vanilla JS** frontend.

## Features

- **Public & Customer**
  - Browse home services across 6 categories (Plumbing, Electrical, Cleaning, AC & HVAC, Carpentry, Painting)
  - Live search, category filtering, and max-price filtering
  - Service detail view with provider info and verified customer reviews
  - Instant appointment booking with date/time slot, address, and notes
  - Customer dashboard ("My Bookings") with status filtering, simulated online payment, booking cancellation, and 1–5 star reviews on completed jobs
- **Service Provider ("Provider Studio")**
  - KPI dashboard (Active Services, Total Bookings, Completed Jobs, Paid Revenue)
  - Full CRUD for service listings (Create, Edit, Pause/Activate, Delete)
  - Manage incoming customer bookings (`Pending` -> `Confirmed` -> `In Progress` -> `Completed` or `Cancelled`)
- **Admin ("Admin Console")**
  - Platform analytics (Users, Providers, Services, Bookings, Paid Revenue)
  - Manage user accounts (Enable / Disable)
  - Oversee all platform bookings
- **Security & Auth**
  - JWT-based authentication & role-based access control (`customer`, `provider`, `admin`)
  - Password hashing with `bcryptjs`

## Tech Stack

- **Backend**: Node.js (v22+), Express, JWT, bcryptjs, CORS, dotenv
- **Database**: SQLite (built-in `node:sqlite`, relational schema with foreign keys & auto-seeding)
- **Frontend**: Responsive HTML5, modern CSS3, Fetch API SPA

## Project Structure

```text
home-service-booking-system/
├── backend/
│   ├── config/db.js          # SQLite schema & indexes
│   ├── middleware/auth.js    # JWT authentication & role authorization
│   ├── routes/
│   │   ├── auth.js           # Register, login, profile
│   │   ├── services.js       # Categories & services CRUD + filtering
│   │   ├── bookings.js       # Booking lifecycle & payment
│   │   ├── reviews.js        # Reviews & rating recalculation
│   │   └── admin.js          # Admin analytics & user management
│   ├── utils/seed.js         # Initial database seed data
│   ├── .env.example
│   ├── package.json
│   └── server.js             # Express API + static frontend server
├── frontend/
│   ├── css/styles.css
│   ├── js/api.js
│   ├── js/app.js
│   └── index.html
├── .gitignore
└── README.md
```

## Quick Start

1. **Install dependencies**
   ```bash
   cd backend
   npm install
   ```
2. **Start the server** (automatically creates and seeds `backend/database.sqlite` on first run)
   ```bash
   npm start
   ```
3. **Open the app**
   Visit [http://localhost:5000](http://localhost:5000)

## Demo Accounts

| Role     | Email                   | Password      |
| -------- | ----------------------- | ------------- |
| Customer | `customer@homecare.com` | `customer123` |
| Provider | `provider@homecare.com` | `provider123` |
| Admin    | `admin@homecare.com`    | `admin123`    |

## Push to GitHub

After creating an empty repository on GitHub, run:

```bash
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git branch -M main
git push -u origin main
```
