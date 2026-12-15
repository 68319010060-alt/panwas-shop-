const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'ไม่พบ Token กรุณาเข้าสู่ระบบ' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Token ไม่ถูกต้องหรือหมดอายุ' });
    req.user = user;
    next();
  });
};

// ตรวจสอบสิทธิ์ตามลำดับชั้น: SuperAdmin, Admin, staff, customer
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `สิทธิ์ไม่เพียงพอ (ต้องการสิทธิ์: ${allowedRoles.join(', ')})` 
      });
    }
    next();
  };
};

module.exports = { verifyToken, authorizeRoles };