const express = require('express');
const { pool: db, logAudit } = require('../db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM coupons WHERE is_active = TRUE ORDER BY id DESC');
  res.json(rows);
});

router.post('/validate', async (req, res) => {
  try {
    const { code, subtotal } = req.body;
    const [rows] = await db.query('SELECT * FROM coupons WHERE code = ? AND is_active = TRUE', [code.toUpperCase()]);
    if (rows.length === 0) return res.status(404).json({ message: 'ไม่พบโค้ดส่วนลดนี้' });
    const coupon = rows[0];
    if (Number(subtotal) < Number(coupon.min_spend)) {
      return res.status(400).json({ message: `ยอดขั้นต่ำคือ ฿${Number(coupon.min_spend).toLocaleString()}` });
    }
    res.json(coupon);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', verifyToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    const { code, discount_type, discount_value, min_spend } = req.body;
    await db.query(
      'INSERT INTO coupons (code, discount_type, discount_value, min_spend) VALUES (?, ?, ?, ?)',
      [code.toUpperCase(), discount_type, discount_value, min_spend || 0]
    );
    await logAudit(req.user.id, req.user.username, req.user.role, 'CREATE_COUPON', `สร้างคูปอง: ${code.toUpperCase()}`);
    res.status(201).json({ message: 'สร้างคูปองส่วนลดสำเร็จ' });
  } catch (err) {
    res.status(400).json({ message: 'รหัสคูปองซ้ำ', error: err.message });
  }
});

router.delete('/:id', verifyToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  await db.query('DELETE FROM coupons WHERE id = ?', [req.params.id]);
  await logAudit(req.user.id, req.user.username, req.user.role, 'DELETE_COUPON', `ลบคูปอง ID #${req.params.id}`);
  res.json({ message: 'ลบคูปองสำเร็จ' });
});

module.exports = router;