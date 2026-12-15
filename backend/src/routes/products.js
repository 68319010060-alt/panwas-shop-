const express = require('express');
const router = express.Router();
const db = require('../db');

// ดึงสินค้าทั้งหมด
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ORDER BY p.id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// เพิ่มสินค้าใหม่
router.post('/', async (req, res) => {
  try {
    const { category_id, name, description, price, stock, size, color, image_url, image_url_2 } = req.body;
    const [result] = await db.query(
      'INSERT INTO products (category_id, name, description, price, stock, size, color, image_url, image_url_2) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [category_id || 1, name, description || '', price, stock || 0, size || '', color || '', image_url || '', image_url_2 || null]
    );
    res.status(201).json({ id: result.insertId, message: 'Product created' });
  } catch (err) {
    console.error('POST /api/products error:', err);
    res.status(500).json({ error: err.message });
  }
});

// แก้ไขสินค้า
router.put('/:id', async (req, res) => {
  try {
    const { category_id, name, description, price, stock, size, color, image_url, image_url_2 } = req.body;
    await db.query(
      'UPDATE products SET category_id = ?, name = ?, description = ?, price = ?, stock = ?, size = ?, color = ?, image_url = ?, image_url_2 = ? WHERE id = ?',
      [category_id || 1, name, description || '', price, stock || 0, size || '', color || '', image_url || '', image_url_2 || null, req.params.id]
    );
    res.json({ message: 'Product updated' });
  } catch (err) {
    console.error('PUT /api/products error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ลบสินค้า
router.delete('/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Product deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;