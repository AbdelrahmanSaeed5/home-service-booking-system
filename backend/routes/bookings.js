const express = require('express');
const { db } = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const BASE_SELECT = `
  SELECT b.*,
         s.title AS service_title,
         s.duration_minutes AS service_duration,
         c.name AS category_name,
         c.icon AS category_icon,
         cu.name AS customer_name,
         cu.email AS customer_email,
         cu.phone AS customer_phone,
         pr.name AS provider_name,
         pr.phone AS provider_phone,
         r.id AS review_id,
         r.rating AS review_rating,
         r.comment AS review_comment
  FROM bookings b
  JOIN services s ON b.service_id = s.id
  JOIN categories c ON s.category_id = c.id
  JOIN users cu ON b.customer_id = cu.id
  JOIN users pr ON b.provider_id = pr.id
  LEFT JOIN reviews r ON r.booking_id = b.id
`;

// GET /api/bookings (scoped by role)
router.get('/', authenticate, (req, res) => {
  const { status } = req.query;
  const conditions = [];
  const params = [];

  if (req.user.role === 'customer') {
    conditions.push('b.customer_id = ?');
    params.push(req.user.id);
  } else if (req.user.role === 'provider') {
    conditions.push('b.provider_id = ?');
    params.push(req.user.id);
  }

  if (status && status !== 'all') {
    conditions.push('b.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const bookings = db
    .prepare(`${BASE_SELECT} ${whereClause} ORDER BY b.created_at DESC, b.id DESC`)
    .all(...params);

  return res.json({ bookings });
});

// POST /api/bookings (create a booking)
router.post('/', authenticate, (req, res) => {
  try {
    const { service_id, scheduled_date, scheduled_time, address, notes = '' } = req.body;

    if (!service_id || !scheduled_date || !scheduled_time || !address) {
      return res.status(400).json({ error: 'Service, date, time, and address are required.' });
    }

    const service = db.prepare('SELECT * FROM services WHERE id = ?').get(Number(service_id));
    if (!service || !service.is_available) {
      return res.status(404).json({ error: 'Service is not available.' });
    }

    if (service.provider_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot book your own service.' });
    }

    const result = db
      .prepare(
        `INSERT INTO bookings (customer_id, service_id, provider_id, scheduled_date, scheduled_time, address, notes, total_price, status, payment_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unpaid')`
      )
      .run(
        req.user.id,
        service.id,
        service.provider_id,
        scheduled_date.trim(),
        scheduled_time.trim(),
        address.trim(),
        notes.trim(),
        service.price
      );

    const created = db.prepare(`${BASE_SELECT} WHERE b.id = ?`).get(Number(result.lastInsertRowid));
    return res.status(201).json({ booking: created });
  } catch (err) {
    console.error('Create booking error:', err);
    return res.status(500).json({ error: 'Failed to create booking.' });
  }
});

// PATCH /api/bookings/:id/status
router.patch('/:id/status', authenticate, (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const { status } = req.body;
    const validStatuses = ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid booking status.' });
    }

    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    // Permission checks
    if (req.user.role === 'customer') {
      if (booking.customer_id !== req.user.id) {
        return res.status(403).json({ error: 'Not authorized to modify this booking.' });
      }
      if (status !== 'cancelled' || !['pending', 'confirmed'].includes(booking.status)) {
        return res.status(400).json({ error: 'Customers can only cancel pending or confirmed bookings.' });
      }
    } else if (req.user.role === 'provider') {
      if (booking.provider_id !== req.user.id) {
        return res.status(403).json({ error: 'Not authorized to modify this booking.' });
      }
    }

    const newPaymentStatus =
      status === 'cancelled' && booking.payment_status === 'paid' ? 'refunded' : booking.payment_status;

    db.prepare(
      `UPDATE bookings
       SET status = ?, payment_status = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, newPaymentStatus, bookingId);

    const updated = db.prepare(`${BASE_SELECT} WHERE b.id = ?`).get(bookingId);
    return res.json({ booking: updated });
  } catch (err) {
    console.error('Update booking status error:', err);
    return res.status(500).json({ error: 'Failed to update booking status.' });
  }
});

// PATCH /api/bookings/:id/pay (simulated payment)
router.patch('/:id/pay', authenticate, (req, res) => {
  const bookingId = Number(req.params.id);
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found.' });
  }
  if (req.user.role !== 'admin' && booking.customer_id !== req.user.id) {
    return res.status(403).json({ error: 'Not authorized to pay for this booking.' });
  }
  if (booking.status === 'cancelled') {
    return res.status(400).json({ error: 'Cannot pay for a cancelled booking.' });
  }

  db.prepare(`UPDATE bookings SET payment_status = 'paid', updated_at = datetime('now') WHERE id = ?`).run(bookingId);
  const updated = db.prepare(`${BASE_SELECT} WHERE b.id = ?`).get(bookingId);
  return res.json({ booking: updated });
});

module.exports = router;
