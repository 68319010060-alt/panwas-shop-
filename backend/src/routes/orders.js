const express = require('express');
const { pool: db, logAudit } = require('../db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// สร้างคำสั่งซื้อ (คำนวณเรท Bulk จากตาราง bulk_settings แบบ Dynamic)
router.post('/', verifyToken, async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { items, coupon_code, shipping_address, note } = req.body;
    if (!items || items.length === 0) throw new Error('ไม่มีสินค้าในตะกร้า');

    let subtotal = 0;
    let totalItems = 0;

    for (const item of items) {
      const [pRows] = await conn.query('SELECT * FROM products WHERE id = ? FOR UPDATE', [item.id]);
      if (pRows.length === 0) throw new Error(`ไม่พบสินค้า ID: ${item.id}`);
      const product = pRows[0];
      if (product.stock < item.qty) {
        throw new Error(`สินค้า "${product.name}" มีสต็อกคงเหลือ ${product.stock} ชิ้น`);
      }
      subtotal += Number(product.price) * Number(item.qty);
      totalItems += Number(item.qty);
      await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [item.qty, item.id]);
    }

    // ดึงตั้งค่า Bulk Discount ปัจจุบัน
    const [bRows] = await conn.query('SELECT * FROM bulk_settings WHERE id = 1');
    const bSet = bRows[0] || { tier1_qty: 5, tier1_discount: 10, tier2_qty: 10, tier2_discount: 20 };

    let bulkDiscount = 0;
    if (totalItems >= Number(bSet.tier2_qty)) {
      bulkDiscount = subtotal * (Number(bSet.tier2_discount) / 100);
    } else if (totalItems >= Number(bSet.tier1_qty)) {
      bulkDiscount = subtotal * (Number(bSet.tier1_discount) / 100);
    }

    let couponDiscount = 0;
    let validCouponCode = null;
    if (coupon_code) {
      const [cRows] = await conn.query('SELECT * FROM coupons WHERE code = ? AND is_active = TRUE', [coupon_code.toUpperCase()]);
      if (cRows.length > 0 && subtotal >= Number(cRows[0].min_spend)) {
        validCouponCode = cRows[0].code;
        couponDiscount = cRows[0].discount_type === 'percent'
          ? (subtotal - bulkDiscount) * (Number(cRows[0].discount_value) / 100)
          : Number(cRows[0].discount_value);
      }
    }

    const totalAmount = Math.max(0, subtotal - bulkDiscount - couponDiscount);

    const [orderRes] = await conn.query(
      `INSERT INTO orders (user_id, subtotal, bulk_discount, coupon_code, coupon_discount, total_amount, total_items, shipping_address, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, subtotal, bulkDiscount, validCouponCode, couponDiscount, totalAmount, totalItems, shipping_address, note || '']
    );

    const orderId = orderRes.insertId;
    for (const item of items) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderId, item.id, item.qty, item.price]
      );
    }

    await conn.commit();
    await logAudit(req.user.id, req.user.username, req.user.role, 'CREATE_ORDER', `สร้างคำสั่งซื้อ #${orderId} (${totalItems} ชิ้น) ยอด ฿${totalAmount}`);
    res.status(201).json({ message: 'สั่งซื้อสำเร็จ!', orderId, totalAmount });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ message: err.message });
  } finally {
    conn.release();
  }
});

// ลูกค้าแนบสลิปโอนเงิน (Customer)
router.put('/:id/slip', verifyToken, async (req, res) => {
  try {
    const { payment_slip } = req.body;
    await db.query('UPDATE orders SET payment_slip = ? WHERE id = ? AND user_id = ?', [payment_slip, req.params.id, req.user.id]);
    await logAudit(req.user.id, req.user.username, req.user.role, 'UPLOAD_SLIP', `ลูกค้าแนบสลิปโอนเงินสำหรับออเดอร์ #${req.params.id}`);
    res.json({ message: 'แนบหลักฐานการโอนเงินเรียบร้อย รอแอดมินตรวจสอบ' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ลูกค้ากดยกเลิกออเดอร์เอง (เฉพาะตอนยัง pending)
router.put('/:id/cancel', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (rows.length === 0) return res.status(404).json({ message: 'ไม่พบออเดอร์' });
    if (rows[0].status !== 'pending') return res.status(400).json({ message: 'ไม่สามารถยกเลิกได้เนื่องจากร้านค้าดำเนินการแล้ว' });

    await db.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [req.params.id]);
    await logAudit(req.user.id, req.user.username, req.user.role, 'CANCEL_ORDER', `ลูกค้ายกเลิกออเดอร์ #${req.params.id}`);
    res.json({ message: 'ยกเลิกคำสั่งซื้อเรียบร้อย' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ประวัติคำสั่งซื้อของตัวเอง (Customer)
router.get('/my-orders', verifyToken, async (req, res) => {
  try {
    const [orders] = await db.query('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', [req.user.id]);
    for (let o of orders) {
      const [items] = await db.query(`
        SELECT oi.*, p.name AS product_name FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?
      `, [o.id]);
      o.items = items;
    }
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ดึงคำสั่งซื้อทั้งหมด (SuperAdmin, Admin, staff)
router.get('/all', verifyToken, authorizeRoles('SuperAdmin', 'Admin', 'staff'), async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT o.*, u.full_name AS customer_name, u.username, u.phone AS customer_phone, u.tax_id
      FROM orders o JOIN users u ON o.user_id = u.id ORDER BY o.id DESC
    `);
    for (let o of orders) {
      const [items] = await db.query(`
        SELECT oi.*, p.name AS product_name, p.size, p.color FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?
      `, [o.id]);
      o.items = items;
    }
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// อัปเดตสถานะ + เลขพัสดุ (SuperAdmin, Admin, staff)
router.put('/:id/status', verifyToken, authorizeRoles('SuperAdmin', 'Admin', 'staff'), async (req, res) => {
  try {
    const { status, tracking_number } = req.body;
    // ป้องกัน staff ยกเลิกออเดอร์ (ให้เฉพาะ SuperAdmin/Admin ยกเลิกได้)
    if (status === 'cancelled' && req.user.role === 'staff') {
      return res.status(403).json({ message: 'พนักงาน (staff) ไม่มีสิทธิ์ยกเลิกออเดอร์ กรุณาแจ้ง Admin' });
    }
    await db.query(
      'UPDATE orders SET status = ?, tracking_number = COALESCE(?, tracking_number) WHERE id = ?',
      [status, tracking_number, req.params.id]
    );
    await logAudit(req.user.id, req.user.username, req.user.role, 'UPDATE_ORDER', `อัปเดตออเดอร์ #${req.params.id} -> สถานะ: ${status} ${tracking_number ? `(Tracking: ${tracking_number})` : ''}`);
    res.json({ message: 'อัปเดตคำสั่งซื้อเรียบร้อย' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;