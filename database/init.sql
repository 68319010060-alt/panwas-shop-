SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

CREATE DATABASE IF NOT EXISTS rproduct_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rproduct_db;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role ENUM('SuperAdmin', 'Admin', 'staff', 'customer') NOT NULL DEFAULT 'customer',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    size VARCHAR(20) DEFAULT 'Free Size',
    color VARCHAR(50) DEFAULT 'ดำ',
    image_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    total_amount DECIMAL(10, 2) NOT NULL,
    status ENUM('pending', 'paid', 'shipped', 'delivered', 'cancelled') DEFAULT 'pending',
    shipping_address TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ข้อมูลตั้งต้น (Password สำหรับทุกบัญชีทดสอบคือ: 123456)
INSERT INTO users (username, email, password_hash, full_name, role) VALUES
('superadmin', 'super@panwas.com', '$2a$10$wW8G/nO1Z9u3y7z8X/K5C.eR4z1G7m9V0b2N4m6Q8w0E2r4T6y8U0', 'ผู้ดูแลสูงสุด Panwas', 'SuperAdmin'),
('admin', 'admin@panwas.com', '$2a$10$wW8G/nO1Z9u3y7z8X/K5C.eR4z1G7m9V0b2N4m6Q8w0E2r4T6y8U0', 'แอดมินร้านค้า', 'Admin'),
('staff', 'staff@panwas.com', '$2a$10$wW8G/nO1Z9u3y7z8X/K5C.eR4z1G7m9V0b2N4m6Q8w0E2r4T6y8U0', 'พนักงานแพ็คของ', 'staff'),
('customer', 'customer@panwas.com', '$2a$10$wW8G/nO1Z9u3y7z8X/K5C.eR4z1G7m9V0b2N4m6Q8w0E2r4T6y8U0', 'ลูกค้าทั่วไป', 'customer');

INSERT INTO categories (name, description) VALUES
('เสื้อยืด & เสื้อเชิ้ต', 'เสื้อผ้าแฟชั่นใส่สบาย สไตล์มินิมอล'),
('เดรส & กระโปรง', 'ชุดเดรสแฟชั่นสำหรับทุกโอกาส'),
('กางเกง', 'กางเกงยีนส์ และกางเกงสแล็คทรงสวย');

INSERT INTO products (category_id, name, description, price, stock, size, color, image_url) VALUES
(1, 'เสื้อยืด Oversize คอตตอน 100%', 'ผ้านุ่ม ระบายอากาศได้ดี ทรงสวย', 390.00, 50, 'L', 'ขาว', 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500'),
(1, 'เสื้อเชิ้ตลินินแขนสั้น', 'สไตล์เกาหลี แมทช์ง่าย ใส่ได้ทุกวัน', 590.00, 30, 'M', 'เบจ', 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=500'),
(2, 'มินิเดรสลายดอกไม้', 'ผ้าชีฟองพริ้วสวย มีซับในอย่างดี', 750.00, 20, 'S', 'ชมพูพาสเทล', 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=500'),
(3, 'กางเกงยีนส์ทรงกระบอกใหญ่', 'ผ้ายีนส์ฟอกสีวินเทจ เก็บทรงสวย', 890.00, 25, 'M', 'ยีนส์อ่อน', 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=500');