const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'db',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'rootpassword',
  database: process.env.DB_NAME || 'rproduct_db',
  charset: 'utf8mb4',
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 10
});

pool.on('connection', (connection) => {
  connection.query("SET NAMES 'utf8mb4' COLLATE 'utf8mb4_unicode_ci'");
});

async function logAudit(userId, username, role, action, details) {
  try {
    await pool.query(
      'INSERT INTO audit_logs (user_id, username, role, action, details) VALUES (?, ?, ?, ?, ?)',
      [userId || 0, username || 'system', role || 'system', action, details]
    );
  } catch (e) {
    console.error('Audit Log Error:', e.message);
  }
}

async function initDB() {
  try {
    await pool.query("ALTER DATABASE rproduct_db CHARACTER SET = utf8mb4 COLLATE = utf8mb4_unicode_ci");

    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) NOT NULL UNIQUE,
        email VARCHAR(100) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(100) NOT NULL,
        phone VARCHAR(30) DEFAULT '',
        default_address TEXT,
        tax_id VARCHAR(50) DEFAULT '',
        role ENUM('SuperAdmin', 'Admin', 'staff', 'customer') NOT NULL DEFAULT 'customer',
        is_banned BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // เน€เธโฌเน€เธยเนยเธเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธโ€เน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเน€เธโ€ฆเน€เธโฌเน€เธยเน€เธโ€เน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเนโฌเธเน€เธโฌเน€เธยเน€เธโ€เน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเน€เธโ€เน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเนยเธเน€เธโฌเน€เธยเนโฌยเน€เธโฌเน€เธยเน€เธโ€เน€เธโฌเน€เธยเน€เธย (เน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเน€เธโ€เน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเนโฌยเน€เธโฌเน€เธยเน€เธโ€ขเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเน€เธโ€ขเน€เธโฌเน€เธยเนโฌเธเน€เธโฌเน€เธยเน€เธโ€เน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเน€เธโ€เน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเน€เธยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธโ€ฆเน€เธโฌเน€เธยเธขยเน€เธโฌเน€เธยเน€เธย)
    const alterQueries = [
      "ALTER TABLE users ADD COLUMN phone VARCHAR(30) DEFAULT ''",
      "ALTER TABLE users ADD COLUMN default_address TEXT",
      "ALTER TABLE users ADD COLUMN tax_id VARCHAR(50) DEFAULT ''",
      "ALTER TABLE users ADD COLUMN is_banned BOOLEAN DEFAULT FALSE",
      "ALTER TABLE orders ADD COLUMN payment_slip TEXT",
      "ALTER TABLE orders ADD COLUMN tracking_number VARCHAR(100) DEFAULT ''", "ALTER TABLE products MODIFY COLUMN image_url LONGTEXT"
    ];
    for (const q of alterQueries) {
      try { await pool.query(q); } catch (e) {}
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bulk_settings (
        id INT PRIMARY KEY DEFAULT 1,
        tier1_qty INT NOT NULL DEFAULT 5,
        tier1_discount DECIMAL(5, 2) NOT NULL DEFAULT 10.00,
        tier2_qty INT NOT NULL DEFAULT 10,
        tier2_discount DECIMAL(5, 2) NOT NULL DEFAULT 20.00
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await pool.query(`
      INSERT IGNORE INTO bulk_settings (id, tier1_qty, tier1_discount, tier2_qty, tier2_discount)
      VALUES (1, 5, 10.00, 10, 20.00)
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT,
        username VARCHAR(50),
        role VARCHAR(30),
        action VARCHAR(100),
        details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log('Full Enterprise DB Schema & RBAC initialized!');
  } catch (err) {
    console.error('Database Init Error:', err);
  }
}

initDB();
module.exports = { pool, logAudit };