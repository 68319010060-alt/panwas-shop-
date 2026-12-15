const db = require('./src/db');

async function seedTwoColorJeans() {
  try {
    const [cats] = await db.query('SELECT id FROM categories LIMIT 1');
    const catId = cats[0]?.id || 1;

    const name = 'กางเกงยีนส์ขากว้างสตรีทแวร์ แต่งโบว์ & ลายปักหัวใจ (2 สี)';
    const [exists] = await db.query('SELECT id FROM products WHERE name = ?', [name]);

    if (exists.length === 0) {
      await db.query(
        'INSERT INTO products (category_id, name, description, price, stock, size, color, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          catId,
          name,
          'กางเกงยีนส์ทรงขากว้างสไตล์สตรีทแฟชั่น ฟอกสีสวยมีมิติ ดีเทลปักลายหัวใจและตัวอักษรพร้อมแต่งโบว์ด้านข้างสุดน่ารัก เอวยางยืดด้านหลังใส่สบาย คล่องตัว มีให้เลือก 2 สี (สีฟ้าฟอก Blue และ สีดำฟอก Black)',
          490,
          65,
          'S (เอว 25-26") / M (เอว 27-28") / L (เอว 29-30") / XL (เอว 31-32") / 2XL (เอว 33-34")',
          'Blue (สีฟ้ายีนส์) / Black (สีดำฟอก)',
          'https://images.unsplash.com/photo-1542272604-787c3835535d?w=800&q=80'
        ]
      );
      console.log('SUCCESS: เพิ่มสินค้า 2 สีพร้อมดีเทลเรียบร้อย!');
    }
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

seedTwoColorJeans();