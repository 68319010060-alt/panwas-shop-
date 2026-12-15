const db = require('./src/db');
(async () => {
  try {
    const [cols] = await db.query("SHOW COLUMNS FROM products LIKE 'image_url_2'");
    if (cols.length === 0) {
      await db.query("ALTER TABLE products ADD COLUMN image_url_2 TEXT NULL AFTER image_url");
      console.log("ADDED image_url_2 column");
    }
    process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
})();