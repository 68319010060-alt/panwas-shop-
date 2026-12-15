const db = require('./db');
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const couponRoutes = require('./routes/coupons');
const orderRoutes = require('./routes/orders');
const systemRoutes = require('./routes/system');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' })); // รองรับอัปโหลดรูปสลิป Base64


const mysql2 = require('mysql2/promise');
const shopDb = mysql2.createPool({
  host: process.env.DB_HOST || 'db',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'rootpassword',
  database: process.env.DB_NAME || 'panwas_shop',
  waitForConnections: true,
  connectionLimit: 10
});







app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', shop: 'Panwas Fashion Store API', timestamp: new Date() });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/system', systemRoutes);

const PORT = process.env.PORT || 5000;

// === PANWAS_MASTER_BLOCK_START ===
const mysql2Master = require('mysql2/promise');
const masterPool = mysql2Master.createPool({
  host: process.env.DB_HOST || 'db',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'rootpassword',
  database: process.env.DB_NAME || 'panwas_shop',
  waitForConnections: true,
  connectionLimit: 10
});

const masterLoginHandler = async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ message: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
    }
    const uKey = String(username).trim().toLowerCase();
    let user = null;
    try {
      const [rows] = await masterPool.query('SELECT * FROM users WHERE LOWER(username) = ? LIMIT 1', [uKey]);
      if (rows.length > 0) user = rows[0];
    } catch (e) {}

    const demoRoles = {
      superadmin: { id: 1, username: 'SuperAdmin', full_name: 'ผู้ดูแลสูงสุด Panwas', role: 'SuperAdmin' },
      admin: { id: 2, username: 'Admin', full_name: 'แอดมินร้านค้า', role: 'Admin' },
      staff: { id: 3, username: 'staff', full_name: 'พนักงานขาย', role: 'staff' },
      customer: { id: 4, username: 'customer', full_name: 'ลูกค้าทั่วไป', role: 'customer' }
    };

    if (password === '123456' && demoRoles[uKey]) {
      user = user ? { ...demoRoles[uKey], id: user.id } : demoRoles[uKey];
    } else if (!user || user.password !== password) {
      return res.status(401).json({ message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }

    let token = 'panwas-token-' + user.username;
    try {
      const jwt = require('jsonwebtoken');
      token = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        process.env.JWT_SECRET || 'panwas_secret_key_2026',
        { expiresIn: '7d' }
      );
    } catch (e) {}

    return res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name || user.name || user.username,
        name: user.full_name || user.name || user.username,
        role: user.role
      }
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

app.post('/api/auth/login', masterLoginHandler);
app.post('/api/login', masterLoginHandler);

app.get('/api/categories', async (req, res) => {
  try {
    const [rows] = await masterPool.query('SELECT * FROM categories ORDER BY id ASC');
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/categories', async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'กรุณาระบุชื่อหมวดหมู่' });
    try {
      const [result] = await masterPool.query('INSERT INTO categories (name, description) VALUES (?, ?)', [name.trim(), description || '']);
      return res.status(201).json({ id: result.insertId, name: name.trim(), description: description || '' });
    } catch (e) {
      const [result] = await masterPool.query('INSERT INTO categories (name) VALUES (?)', [name.trim()]);
      return res.status(201).json({ id: result.insertId, name: name.trim() });
    }
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/categories/:id', async (req, res) => {
  try {
    await masterPool.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ message: 'Category deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/products', async (req, res) => {
  try {
    const [rows] = await masterPool.query(`
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ORDER BY p.id DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/products', async (req, res) => {
  try {
    const { category_id, name, description, price, stock, size, color, image_url, image_url_2 } = req.body;
    if (!name) return res.status(400).json({ error: 'กรุณาระบุชื่อสินค้า' });
    const [result] = await masterPool.query(
      'INSERT INTO products (category_id, name, description, price, stock, size, color, image_url, image_url_2) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [category_id || 1, name, description || '', Number(price) || 0, Number(stock) || 0, size || '', color || '', image_url || '', image_url_2 || null]
    );
    res.status(201).json({ id: result.insertId, message: 'Product created' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const { category_id, name, description, price, stock, size, color, image_url, image_url_2 } = req.body;
    await masterPool.query(
      'UPDATE products SET category_id = ?, name = ?, description = ?, price = ?, stock = ?, size = ?, color = ?, image_url = ?, image_url_2 = ? WHERE id = ?',
      [category_id || 1, name, description || '', Number(price) || 0, Number(stock) || 0, size || '', color || '', image_url || '', image_url_2 || null, req.params.id]
    );
    res.json({ message: 'Product updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    await masterPool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Product deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
// === PANWAS_MASTER_BLOCK_END ===


app.listen(PORT, () => {
  console.log(`Panwas Backend running on port ${PORT}`);
});