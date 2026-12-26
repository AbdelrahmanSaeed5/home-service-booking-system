# HomeCare — Full-Stack Home Service Booking Platform

A clean, security-hardened full-stack **Home Service Booking Platform** featuring dedicated **Customer** and **Tradesperson (Electrician, Plumber, HVAC, Cleaning, Carpentry, Painting)** portals — built with **Node.js + Express**, **SQLite (`node:sqlite` WAL)**, and a warm editorial **HTML5 / CSS3 / ES2025 SPA** (`Fraunces` + `DM Sans` + `JetBrains Mono`).

## Features

- **Public Services Catalog**
  - Live debounced search and trade category tabs (`Plumbing`, `Electrical`, `AC & HVAC`, `Cleaning`, `Carpentry`, `Painting`)
  - Upfront fixed pricing, verified ratings, and live technician time-slot availability
- **Customer Portal**
  - Homeowner sign-in & registration (plus 1-click Demo Customer login)
  - Appointment tracking (`Upcoming & Active` / `Completed & Past`), double-booking conflict protection, online payment, two-way messaging with technicians, cancellation with automatic refund status, and 1–5★ reviews
- **Tradesperson Portal (Electrician • Plumber • HVAC • Cleaning)**
  - Technician registration & profile management with trade `specialty`
  - Quick demo portals for **Plumber & HVAC**, **Electrician & Carpenter**, and **Cleaning & Painting**
  - Step-by-step job progression (`Accept Job` → `Start Work` → `Mark Completed`), customer messaging, earnings KPIs, and service listing management (`Add`, `Edit`, `Pause/Activate`)
- **Admin Overview & Hardened Backend**
  - Platform KPIs, user activation controls, category & promo code APIs
  - Security headers (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`), auth IP rate limiting, `100kb` JSON limit, async `bcryptjs`, `HS256`-pinned JWTs, HTTP(S) URL validation, parameterized SQLite queries, and automated integration tests (`node:test`)

## Quick Start

```bash
cd backend
npm install
npm test      # Runs the automated API & security test suite
npm start     # Starts server & auto-seeds SQLite at http://localhost:5000
```

## Demo Accounts

| Portal / Role               | Email                   | Password      |
| --------------------------- | ----------------------- | ------------- |
| Customer                    | `customer@homecare.com` | `customer123` |
| Plumber & HVAC              | `provider@homecare.com` | `provider123` |
| Electrician & Carpenter     | `karim@homecare.com`    | `provider123` |
| Cleaning & Painting         | `sara@homecare.com`     | `provider123` |
| Admin                       | `admin@homecare.com`    | `admin123`    |
