const express = require('express');
const { pool: db, logAudit } = require('../db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// ดึงตั้งค่า Bulk Discount (Public เพื่อให้หน้าเว็บคำนวณโชว์ลูกค้าได้)
router.get('/bulk-settings', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM bulk_settings WHERE id = 1');
  res.json(rows[0]);
});

// แก้ไขตั้งค่า Bulk Discount (เฉพาะ SuperAdmin)
router.put('/bulk-settings', verifyToken, authorizeRoles('SuperAdmin'), async (req, res) => {
  const { tier1_qty, tier1_discount, tier2_qty, tier2_discount } = req.body;
  await db.query(
    'UPDATE bulk_settings SET tier1_qty=?, tier1_discount=?, tier2_qty=?, tier2_discount=? WHERE id = 1',
    [tier1_qty, tier1_discount, tier2_qty, tier2_discount]
  );
  await logAudit(req.user.id, req.user.username, req.user.role, 'UPDATE_BULK_CONFIG', `ปรับเรทส่วนลดส่ง: ${tier1_qty}ชิ้น(-${tier1_discount}%), ${tier2_qty}ชิ้น(-${tier2_discount}%)`);
  res.json({ message: 'อัปเดตเรทส่วนลดซื้อจำนวนมากเรียบร้อย' });
});

// ดึงข้อมูล Dashboard สรุปยอดขาย (SuperAdmin, Admin)
router.get('/dashboard', verifyToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  const [[sales]] = await db.query(`
    SELECT 
      COUNT(*) AS total_orders,
      COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS net_revenue,
      COALESCE(SUM(CASE WHEN status != 'cancelled' THEN (bulk_discount + coupon_discount) ELSE 0 END), 0) AS total_discounts,
      COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_orders,
      COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS to_pack_orders
    FROM orders
  `);
  const [[lowStock]] = await db.query('SELECT COUNT(*) AS count FROM products WHERE stock < 15');
  res.json({ ...sales, low_stock_count: lowStock.count });
});

// ดึง Audit Logs (SuperAdmin, Admin)
router.get('/audit-logs', verifyToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  const [rows] = await db.query('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100');
  res.json(rows);
});

module.exports = router;