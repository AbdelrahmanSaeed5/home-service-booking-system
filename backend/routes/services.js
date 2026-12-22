const express = require('express');
const { db } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/services/categories
router.get('/categories', (req, res) => {
  const categories = db
    .prepare(
      `SELECT c.*, COUNT(s.id) AS service_count
       FROM categories c
       LEFT JOIN services s ON s.category_id = c.id AND s.is_available = 1
       GROUP BY c.id
       ORDER BY c.name ASC`
    )
    .all();
  return res.json({ categories });
});

// GET /api/services
router.get('/', (req, res) => {
  const { search = '', category = '', minPrice, maxPrice, providerId, includeUnavailable } = req.query;

  const conditions = [];
  const params = [];

  if (includeUnavailable !== 'true') {
    conditions.push('s.is_available = 1');
  }
  if (search.trim()) {
    conditions.push('(s.title LIKE ? OR s.description LIKE ? OR u.name LIKE ? OR c.name LIKE ?)');
    const like = `%${search.trim()}%`;
    params.push(like, like, like, like);
  }
  if (category.trim()) {
    conditions.push('(c.slug = ? OR c.id = ?)');
    params.push(category.trim(), Number(category) || -1);
  }
  if (minPrice !== undefined && minPrice !== '') {
    conditions.push('s.price >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    conditions.push('s.price <= ?');
    params.push(Number(maxPrice));
  }
  if (providerId) {
    conditions.push('s.provider_id = ?');
    params.push(Number(providerId));
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const services = db
    .prepare(
      `SELECT s.*,
              c.name AS category_name,
              c.slug AS category_slug,
              c.icon AS category_icon,
              u.name AS provider_name,
              u.phone AS provider_phone,
              u.bio AS provider_bio
       FROM services s
       JOIN categories c ON s.category_id = c.id
       JOIN users u ON s.provider_id = u.id
       ${whereClause}
       ORDER BY s.rating_avg DESC, s.created_at DESC`
    )
    .all(...params);

  return res.json({ services });
});

// GET /api/services/:id
router.get('/:id', (req, res) => {
  const service = db
    .prepare(
      `SELECT s.*,
              c.name AS category_name,
              c.slug AS category_slug,
              c.icon AS category_icon,
              u.name AS provider_name,
              u.email AS provider_email,
              u.phone AS provider_phone,
              u.bio AS provider_bio
       FROM services s
       JOIN categories c ON s.category_id = c.id
       JOIN users u ON s.provider_id = u.id
       WHERE s.id = ?`
    )
    .get(Number(req.params.id));

  if (!service) {
    return res.status(404).json({ error: 'Service not found.' });
  }

  const reviews = db
    .prepare(
      `SELECT r.*, u.name AS customer_name
       FROM reviews r
       JOIN users u ON r.customer_id = u.id
       WHERE r.service_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(service.id);

  return res.json({ service, reviews });
});

// POST /api/services (provider or admin)
router.post('/', authenticate, authorize('provider', 'admin'), (req, res) => {
  try {
    const {
      category_id,
      title,
      description,
      price,
      duration_minutes = 60,
      location = 'Cairo, Egypt',
      image_url = ''
    } = req.body;

    if (!category_id || !title || !description || price === undefined) {
      return res.status(400).json({ error: 'Category, title, description, and price are required.' });
    }
    if (Number(price) < 0) {
      return res.status(400).json({ error: 'Price must be non-negative.' });
    }

    const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(Number(category_id));
    if (!cat) {
      return res.status(400).json({ error: 'Invalid category.' });
    }

    const result = db
      .prepare(
        `INSERT INTO services (provider_id, category_id, title, description, price, duration_minutes, location, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        Number(category_id),
        title.trim(),
        description.trim(),
        Number(price),
        Number(duration_minutes) || 60,
        location.trim() || 'Cairo, Egypt',
        image_url.trim()
      );

    const created = db.prepare('SELECT * FROM services WHERE id = ?').get(Number(result.lastInsertRowid));
    return res.status(201).json({ service: created });
  } catch (err) {
    console.error('Create service error:', err);
    return res.status(500).json({ error: 'Failed to create service.' });
  }
});

// PUT /api/services/:id (owner provider or admin)
router.put('/:id', authenticate, authorize('provider', 'admin'), (req, res) => {
  try {
    const serviceId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(serviceId);
    if (!existing) {
      return res.status(404).json({ error: 'Service not found.' });
    }
    if (req.user.role !== 'admin' && existing.provider_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own services.' });
    }

    const { category_id, title, description, price, duration_minutes, location, image_url, is_available } = req.body;

    db.prepare(
      `UPDATE services
       SET category_id = COALESCE(?, category_id),
           title = COALESCE(?, title),
           description = COALESCE(?, description),
           price = COALESCE(?, price),
           duration_minutes = COALESCE(?, duration_minutes),
           location = COALESCE(?, location),
           image_url = COALESCE(?, image_url),
           is_available = COALESCE(?, is_available)
       WHERE id = ?`
    ).run(
      category_id !== undefined ? Number(category_id) : null,
      title !== undefined ? title.trim() : null,
      description !== undefined ? description.trim() : null,
      price !== undefined ? Number(price) : null,
      duration_minutes !== undefined ? Number(duration_minutes) : null,
      location !== undefined ? location.trim() : null,
      image_url !== undefined ? image_url.trim() : null,
      is_available !== undefined ? (is_available ? 1 : 0) : null,
      serviceId
    );

    const updated = db.prepare('SELECT * FROM services WHERE id = ?').get(serviceId);
    return res.json({ service: updated });
  } catch (err) {
    console.error('Update service error:', err);
    return res.status(500).json({ error: 'Failed to update service.' });
  }
});

// DELETE /api/services/:id (owner provider or admin)
router.delete('/:id', authenticate, authorize('provider', 'admin'), (req, res) => {
  const serviceId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(serviceId);
  if (!existing) {
    return res.status(404).json({ error: 'Service not found.' });
  }
  if (req.user.role !== 'admin' && existing.provider_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own services.' });
  }

  db.prepare('DELETE FROM services WHERE id = ?').run(serviceId);
  return res.json({ message: 'Service deleted successfully.' });
});

module.exports = router;
