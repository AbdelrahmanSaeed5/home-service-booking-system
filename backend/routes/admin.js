const express = require('express');
const { db } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorize('admin'));

// GET /api/admin/stats
router.get('/stats', (req, res) => {
  const totalUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const totalProviders = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'provider'").get().count;
  const totalCustomers = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'").get().count;
  const totalServices = db.prepare('SELECT COUNT(*) AS count FROM services').get().count;
  const totalBookings = db.prepare('SELECT COUNT(*) AS count FROM bookings').get().count;
  const totalRevenue =
    db.prepare("SELECT COALESCE(SUM(total_price), 0) AS total FROM bookings WHERE status != 'cancelled' AND payment_status = 'paid'").get()
      .total;

  const bookingsByStatus = db
    .prepare('SELECT status, COUNT(*) AS count FROM bookings GROUP BY status')
    .all();

  return res.json({
    stats: {
      totalUsers,
      totalProviders,
      totalCustomers,
      totalServices,
      totalBookings,
      totalRevenue,
      bookingsByStatus
    }
  });
});

// GET /api/admin/users
router.get('/users', (req, res) => {
  const users = db
    .prepare('SELECT id, name, email, phone, address, role, is_active, created_at FROM users ORDER BY created_at DESC')
    .all();
  return res.json({ users });
});

// PATCH /api/admin/users/:id/toggle
router.patch('/users/:id/toggle', (req, res) => {
  const userId = Number(req.params.id);
  if (userId === req.user.id) {
    return res.status(400).json({ error: 'You cannot deactivate your own admin account.' });
  }
  const user = db.prepare('SELECT id, is_active FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const nextState = user.is_active ? 0 : 1;
  db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(nextState, userId);

  const updated = db
    .prepare('SELECT id, name, email, phone, address, role, is_active, created_at FROM users WHERE id = ?')
    .get(userId);
  return res.json({ user: updated });
});

module.exports = router;
