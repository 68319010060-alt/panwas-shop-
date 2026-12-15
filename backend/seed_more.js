const db = require('./src/db');

async function seedMoreProducts() {
  try {
    // 1. เพิ่มหมวดหมู่ใหม่ (ถ้ายังไม่มี)
    const newCategories = [
      ['เสื้อผ้าแฟชั่น', 'เสื้อยืด เสื้อเชิ้ต เบลเซอร์ สไตล์เกาหลี'],
      ['กางเกง & ยีนส์', 'กางเกงยีนส์ทรงตรง กางเกงสแล็ค กางเกงลำลอง'],
      ['กระเป๋า & รองเท้า', 'กระเป๋าสะพายข้าง กระเป๋าเป้ รองเท้าผ้าใบ'],
      ['เครื่องประดับ & หมวก', 'หมวกแก๊ป แว่นกันแดด แอคเซสซอรี่']
    ];

    for (const [name, desc] of newCategories) {
      const [exists] = await db.query('SELECT id FROM categories WHERE name = ?', [name]);
      if (exists.length === 0) {
        await db.query('INSERT INTO categories (name, description) VALUES (?, ?)', [name, desc]);
      }
    }

    const [cats] = await db.query('SELECT id, name FROM categories');
    const getCatId = (keyword) => {
      const found = cats.find(c => c.name.includes(keyword));
      return found ? found.id : (cats[0]?.id || 1);
    };

    // 2. รายการสินค้าใหม่ 10 รายการ
    const products = [
      {
        category_id: getCatId('กางเกง'),
        name: 'กางเกงยีนส์ผู้ชาย ขากว้าง ทรงตรง วินเทจ',
        description: 'ผ้ายีนส์ฟอกนิ่ม ใส่สบาย ไม่ร้อน ทรงขากว้างสไตล์เกาหลี แมทช์ง่ายทั้งใส่เที่ยวและใส่ทำงาน ตะเข็บแน่นแข็งแรงทนทาน',
        price: 390,
        stock: 85,
        size: 'M / L / XL / 2XL',
        color: 'สีเทาอ่อน / ฟ้า / ฟ้าสว่าง / ดำ',
        image_url: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=800&q=80'
      },
      {
        category_id: getCatId('เสื้อผ้า'),
        name: 'เสื้อเชิ้ตผ้าซาติน แขนยาว สไตล์มินิมอล',
        description: 'เนื้อผ้าซาตินเกรดพรีเมียม สัมผัสลื่นเย็นสบาย ทิ้งตัวสวย ยับยาก ใส่ทำงานหรือออกงานดูเรียบหรู',
        price: 350,
        stock: 60,
        size: 'S / M / L / XL',
        color: 'ขาว / ครีม / ดำ / ชมพูอ่อน',
        image_url: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80'
      },
      {
        category_id: getCatId('เสื้อผ้า'),
        name: 'เสื้อยืด Oversize ผ้าคอตตอน 100% หนานุ่ม',
        description: 'ผ้า Cotton Comb 100% ระบายอากาศดีเยี่ยม ทรงไหล่ตกสไตล์สตรีท ไม่ย้วยหลังซัก',
        price: 220,
        stock: 120,
        size: 'M / L / XL',
        color: 'ขาว / ดำ / เทาเข้ม / น้ำตาล',
        image_url: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80'
      },
      {
        category_id: getCatId('เสื้อผ้า'),
        name: 'เสื้อเบลเซอร์สูทลำลอง ทรงเกาหลี',
        description: 'เบลเซอร์ทรงสวย มีซับในทั้งตัว ใส่คลุมทับเสื้อยืดหรือเสื้อเชิ้ตช่วยเสริมบุคลิกให้ดูดีทันที',
        price: 690,
        stock: 40,
        size: 'S / M / L / XL',
        color: 'ดำ / เบจ / เทา',
        image_url: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&q=80'
      },
      {
        category_id: getCatId('กางเกง'),
        name: 'กางเกงสแล็คเอวสูง ขากระบอกเล็ก',
        description: 'ผ้าเสิร์ทเนื้อละเอียด ยืดหยุ่นเล็กน้อย เก็บทรงสวย ใส่สบายไม่อึดอัด เหมาะกับวันทำงาน',
        price: 420,
        stock: 70,
        size: 'S / M / L / XL',
        color: 'ดำ / กากี / กรมท่า',
        image_url: 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80'
      },
      {
        category_id: getCatId('กระเป๋า'),
        name: 'กระเป๋าสะพายข้างหนัง PU ทรงกล่องมินิมอล',
        description: 'หนัง PU กันน้ำ ทนรอยขีดข่วน จุโทรศัพท์ กระเป๋าสตางค์ และของใช้จำเป็นได้ครบ สายปรับระดับได้',
        price: 290,
        stock: 55,
        size: 'Free Size',
        color: 'ดำ / น้ำตาล / ขาวงาช้าง',
        image_url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80'
      },
      {
        category_id: getCatId('กระเป๋า'),
        name: 'กระเป๋าเป้สะพายหลัง กันน้ำ ใส่โน้ตบุ๊ก 15.6 นิ้ว',
        description: 'กระเป๋าเป้ดีไซน์โมเดิร์น ช่องเก็บของแยกเป็นสัดส่วน มีช่องบุกันกระแทกสำหรับโน้ตบุ๊ก ผ้ากันละอองน้ำ',
        price: 550,
        stock: 35,
        size: 'Free Size',
        color: 'ดำ / เทา / กรมท่า',
        image_url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80'
      },
      {
        category_id: getCatId('กระเป๋า'),
        name: 'รองเท้าผ้าใบลำลอง พื้นนุ่ม ใส่สบาย',
        description: 'รองเท้าผ้าใบน้ำหนักเบา พื้นยางกันลื่น แผ่นรองด้านในนุ่มรับแรงกระแทก เดินทั้งวันไม่เมื่อย',
        price: 590,
        stock: 50,
        size: '38 / 39 / 40 / 41 / 42 / 43',
        color: 'ขาวล้วน / ขาว-ดำ / ครีม',
        image_url: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80'
      },
      {
        category_id: getCatId('เครื่องประดับ'),
        name: 'หมวกแก๊ปผ้าฟอก วินเทจ ปรับสายได้',
        description: 'ผ้าคอตตอนฟอกสีวินเทจ ปีกหมวกโค้งรับรูปหน้า ด้านหลังเป็นตัวล็อกโลหะปรับขนาดได้',
        price: 150,
        stock: 95,
        size: 'Free Size',
        color: 'ดำ / กากี / เขียวมะกอก / กรมท่า',
        image_url: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=800&q=80'
      },
      {
        category_id: getCatId('เครื่องประดับ'),
        name: 'แว่นกันแดดแฟชั่น กรอบวินเทจ UV400',
        description: 'เลนส์ป้องกันรังสี UV400 ถนอมสายตา กรอบน้ำหนักเบา ใส่ขับรถหรือเดินกลางแจ้งได้สบายตา',
        price: 190,
        stock: 12,
        size: 'Free Size',
        color: 'ดำเงา / กระน้ำตาล',
        image_url: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80'
      }
    ];

    let inserted = 0;
    for (const p of products) {
      const [exists] = await db.query('SELECT id FROM products WHERE name = ?', [p.name]);
      if (exists.length === 0) {
        await db.query(
          'INSERT INTO products (category_id, name, description, price, stock, size, color, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [p.category_id, p.name, p.description, p.price, p.stock, p.size, p.color, p.image_url]
        );
        inserted++;
      }
    }

    console.log(`SUCCESS: เพิ่มสินค้าใหม่เข้าฐานข้อมูลเรียบร้อยแล้ว ${inserted} รายการ!`);
    process.exit(0);
  } catch (err) {
    console.error('ERROR:', err);
    process.exit(1);
  }
}

seedMoreProducts();