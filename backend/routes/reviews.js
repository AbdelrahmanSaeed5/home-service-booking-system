const express = require('express');
const { db } = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// POST /api/reviews
router.post('/', authenticate, (req, res) => {
  try {
    const { booking_id, rating, comment = '' } = req.body;
    const numericRating = Number(rating);

    if (!booking_id || !numericRating || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: 'Booking ID and a rating between 1 and 5 are required.' });
    }

    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(Number(booking_id));
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (booking.customer_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only review your own bookings.' });
    }
    if (booking.status !== 'completed') {
      return res.status(400).json({ error: 'You can only review completed bookings.' });
    }

    const existing = db.prepare('SELECT id FROM reviews WHERE booking_id = ?').get(booking.id);
    if (existing) {
      return res.status(409).json({ error: 'This booking has already been reviewed.' });
    }

    const result = db
      .prepare(
        `INSERT INTO reviews (booking_id, customer_id, service_id, rating, comment)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(booking.id, req.user.id, booking.service_id, numericRating, comment.trim());

    // Recalculate service rating average and count
    db.prepare(
      `UPDATE services
       SET rating_avg = COALESCE((SELECT ROUND(AVG(rating), 1) FROM reviews WHERE service_id = ?), 0),
           rating_count = (SELECT COUNT(*) FROM reviews WHERE service_id = ?)
       WHERE id = ?`
    ).run(booking.service_id, booking.service_id, booking.service_id);

    const review = db
      .prepare(
        `SELECT r.*, u.name AS customer_name
         FROM reviews r
         JOIN users u ON r.customer_id = u.id
         WHERE r.id = ?`
      )
      .get(Number(result.lastInsertRowid));

    return res.status(201).json({ review });
  } catch (err) {
    console.error('Create review error:', err);
    return res.status(500).json({ error: 'Failed to submit review.' });
  }
});

// GET /api/reviews/service/:serviceId
router.get('/service/:serviceId', (req, res) => {
  const reviews = db
    .prepare(
      `SELECT r.*, u.name AS customer_name
       FROM reviews r
       JOIN users u ON r.customer_id = u.id
       WHERE r.service_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(Number(req.params.serviceId));

  return res.json({ reviews });
});

module.exports = router;
