const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../config/db');
const { authenticate, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

// POST /api/auth/register
router.post('/register', (req, res) => {
  try {
    const { name, email, password, phone = '', address = '', role = 'customer', bio = '' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const allowedRole = role === 'provider' ? 'provider' : 'customer';
    const normalizedEmail = email.trim().toLowerCase();

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, phone, address, role, bio)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(name.trim(), normalizedEmail, passwordHash, phone.trim(), address.trim(), allowedRole, bio.trim());

    const user = db
      .prepare('SELECT id, name, email, phone, address, role, bio, is_active, created_at FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid));

    return res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Failed to create account.' });
  }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);

    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!userRow.is_active) {
      return res.status(403).json({ error: 'This account has been deactivated.' });
    }

    const { password_hash, ...user } = userRow;
    return res.json({ token: signToken(user), user });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Failed to log in.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  return res.json({ user: req.user });
});

// PUT /api/auth/me
router.put('/me', authenticate, (req, res) => {
  try {
    const { name, phone, address, bio } = req.body;
    db.prepare(
      `UPDATE users
       SET name = COALESCE(?, name),
           phone = COALESCE(?, phone),
           address = COALESCE(?, address),
           bio = COALESCE(?, bio)
       WHERE id = ?`
    ).run(
      name ? name.trim() : null,
      phone !== undefined ? phone.trim() : null,
      address !== undefined ? address.trim() : null,
      bio !== undefined ? bio.trim() : null,
      req.user.id
    );

    const updated = db
      .prepare('SELECT id, name, email, phone, address, role, bio, is_active, created_at FROM users WHERE id = ?')
      .get(req.user.id);

    return res.json({ user: updated });
  } catch (err) {
    console.error('Profile update error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

module.exports = router;
