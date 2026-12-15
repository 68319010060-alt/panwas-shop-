<script setup>
import { ref, onMounted, computed } from 'vue'
import axios from 'axios'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const role = computed(() => auth.user?.role)
const isSuperAdmin = computed(() => role.value === 'SuperAdmin')
const isAdminOrSuper = computed(() => ['SuperAdmin', 'Admin'].includes(role.value))

const activeTab = ref(isAdminOrSuper.value ? 'dashboard' : 'orders')
const dashboard = ref({})
const products = ref([])
const categories = ref([])
const users = ref([])
const coupons = ref([])
const orders = ref([])
const auditLogs = ref([])
const bulkSettings = ref({ tier1_qty: 5, tier1_discount: 10, tier2_qty: 10, tier2_discount: 20 })

const orderSearch = ref('')
const orderStatusFilter = ref('all')
const productSearch = ref('')
const lowStockOnly = ref(false)

const filteredOrders = computed(() => {
  return orders.value.filter(o => {
    const matchStatus = orderStatusFilter.value === 'all' || o.status === orderStatusFilter.value
    const q = orderSearch.value.toLowerCase().trim()
    const matchText = !q ||
      String(o.id).includes(q) ||
      o.customer_name.toLowerCase().includes(q) ||
      (o.tracking_number && o.tracking_number.toLowerCase().includes(q))
    return matchStatus && matchText
  })
})

const filteredProducts = computed(() => {
  return products.value.filter(p => {
    const matchLowStock = !lowStockOnly.value || p.stock < 15
    const q = productSearch.value.toLowerCase().trim()
    const matchText = !q || p.name.toLowerCase().includes(q) || (p.category_name && p.category_name.toLowerCase().includes(q))
    return matchLowStock && matchText
  })
})

const newProduct = ref({ category_id: 1, name: '', description: '', price: 0, stock: 50, size: 'M', color: 'ดำ', image_url: '' })
const editingProduct = ref(null)

const newCategory = ref({ name: '', description: '' })
const newCoupon = ref({ code: '', discount_type: 'percent', discount_value: 10, min_spend: 0 })
const trackingInputs = ref({})
const selectedSlip = ref(null)

const headers = { Authorization: `Bearer ${auth.token}` }

const fetchData = async () => {
  const [resProd, resCat, resOrd, resCoup, resBulk] = await Promise.all([
    axios.get('http://localhost:5000/api/products'),
    axios.get('http://localhost:5000/api/products/categories'),
    axios.get('http://localhost:5000/api/orders/all', { headers }),
    axios.get('http://localhost:5000/api/coupons'),
    axios.get('http://localhost:5000/api/system/bulk-settings')
  ])
  products.value = resProd.data
  categories.value = resCat.data
  orders.value = resOrd.data
  coupons.value = resCoup.data
  bulkSettings.value = resBulk.data

  orders.value.forEach(o => {
    trackingInputs.value[o.id] = o.tracking_number || ''
  })

  if (isAdminOrSuper.value) {
    const [resDash, resUsers, resLogs] = await Promise.all([
      axios.get('http://localhost:5000/api/system/dashboard', { headers }),
      axios.get('http://localhost:5000/api/auth/users', { headers }),
      axios.get('http://localhost:5000/api/system/audit-logs', { headers })
    ])
    dashboard.value = resDash.data
    users.value = resUsers.data
    auditLogs.value = resLogs.data
  }
}

const handleProductImageUpload = (event, targetObj) => {
  const file = event.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = (e) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const MAX_WIDTH = 800
      const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      targetObj.image_url = canvas.toDataURL('image/jpeg', 0.8)
    }
    img.src = e.target.result
  }
  reader.readAsDataURL(file)
}

const exportSalesCSV = () => {
  let csv = '\uFEFFOrder ID,ลูกค้า,จำนวนชิ้น,ยอดเต็ม,ส่วนลดรวม,ยอดสุทธิ,สถานะ,เลขพัสดุ\n'
  orders.value.forEach(o => {
    const disc = Number(o.bulk_discount) + Number(o.coupon_discount)
    csv += `${o.id},"${o.customer_name}",${o.total_items},${o.subtotal},${disc},${o.total_amount},${o.status},"${o.tracking_number || '-'}"\n`
  })
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `panwas_sales_report_${new Date().toISOString().slice(0,10)}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

const addProduct = async () => {
  await axios.post('http://localhost:5000/api/products', newProduct.value, { headers })
  newProduct.value = { category_id: 1, name: '', description: '', price: 0, stock: 50, size: 'M', color: 'ดำ', image_url: '' }
  alert('เพิ่มสินค้าใหม่เรียบร้อย!')
  fetchData()
}

const openEditModal = (product) => {
  editingProduct.value = { ...product, image_url_2: product.image_url_2 || '' }
}

const saveEditProduct = async () => {
  await axios.put(`http://localhost:5000/api/products/${editingProduct.value.id}`, editingProduct.value, { headers })
  editingProduct.value = null
  alert('อัปเดตข้อมูลและรูปภาพสินค้าเรียบร้อย!')
  fetchData()
}

const restockProduct = async (product) => {
  const qty = prompt(`เพิ่มสต็อก "${product.name}" (คงเหลือ ${product.stock} ชิ้น)\nระบุจำนวนที่ต้องการเพิ่มเข้าคลัง:`, '20')
  if (!qty || isNaN(qty) || Number(qty) <= 0) return
  await axios.patch(`http://localhost:5000/api/products/${product.id}/restock`, { add_qty: Number(qty) }, { headers })
  fetchData()
}

const deductStockProduct = async (product) => {
  const qty = prompt(`ลดสต็อก "${product.name}" (คงเหลือ ${product.stock} ชิ้น)\nระบุจำนวนที่ต้องการนำออกจากสต็อก:`, '1')
  if (!qty || isNaN(qty) || Number(qty) <= 0) return
  const reason = prompt('ระบุเหตุผลการลดสต็อก (เช่น สินค้าชำรุด / ขายหน้าร้าน / นับสต็อกจริง):', 'ปรับยอดสต็อกจริง')
  try {
    await axios.patch(`http://localhost:5000/api/products/${product.id}/restock`, {
      add_qty: -Math.abs(Number(qty)),
      reason
    }, { headers })
    fetchData()
  } catch (err) {
    alert(err.response?.data?.message || 'ไม่สามารถลดสต็อกได้')
  }
}

const deleteProduct = async (product) => {
  if (!confirm(`ยืนยันการลบสินค้า "${product.name}" ออกจากระบบถาวร?`)) return
  await axios.delete(`http://localhost:5000/api/products/${product.id}`, { headers })
  fetchData()
}

const addCategory = async () => {
  await axios.post('http://localhost:5000/api/products/categories', newCategory.value, { headers })
  newCategory.value = { name: '', description: '' }
  fetchData()
}

const updateOrder = async (orderId, status) => {
  try {
    await axios.put(`http://localhost:5000/api/orders/${orderId}/status`, {
      status,
      tracking_number: trackingInputs.value[orderId]
    }, { headers })
    alert('บันทึกสถานะและเลขพัสดุเรียบร้อย')
    fetchData()
  } catch (err) {
    alert(err.response?.data?.message || 'ไม่มีสิทธิ์ดำเนินการ')
    fetchData()
  }
}

const printPackingSlip = (order) => {
  const itemsHtml = order.items.map(i => `<li>${i.product_name} (${i.size}/${i.color}) x <strong>${i.quantity} ชิ้น</strong></li>`).join('')
  const win = window.open('', '', 'width=600,height=600')
  win.document.write(`
    <html><head><title>ใบปะหน้าพัสดุ #${order.id}</title></head>
    <body style="font-family: sans-serif; padding: 20px; border: 2px solid #000;">
      <h2>PANWAS SHOP - ใบปะหน้าพัสดุ (Order #${order.id})</h2>
      <p><strong>ผู้รับ:</strong> ${order.customer_name} (${order.customer_phone || '-'})</p>
      <p><strong>ที่อยู่จัดส่ง:</strong> ${order.shipping_address}</p>
      <p><strong>หมายเหตุ:</strong> ${order.note || '-'}</p>
      <hr>
      <h4>รายการสินค้าที่ต้องแพ็ค (รวม ${order.total_items} ชิ้น):</h4>
      <ul>${itemsHtml}</ul>
      <script>window.print();<\/script>
    </body></html>
  `)
}

const saveBulkSettings = async () => {
  await axios.put('http://localhost:5000/api/system/bulk-settings', bulkSettings.value, { headers })
  alert('อัปเดตตั้งค่าส่วนลดซื้อจำนวนมากเรียบร้อย!')
}

const addCoupon = async () => {
  await axios.post('http://localhost:5000/api/coupons', newCoupon.value, { headers })
  newCoupon.value = { code: '', discount_type: 'percent', discount_value: 10, min_spend: 0 }
  fetchData()
}

const deleteCoupon = async (id) => {
  await axios.delete(`http://localhost:5000/api/coupons/${id}`, { headers })
  fetchData()
}

const changeRole = async (userId, newRole) => {
  await axios.put(`http://localhost:5000/api/auth/users/${userId}/role`, { role: newRole }, { headers })
  alert('อัปเดตสิทธิ์เรียบร้อย')
  fetchData()
}

const toggleBan = async (u) => {
  await axios.put(`http://localhost:5000/api/auth/users/${u.id}/ban`, { is_banned: !u.is_banned }, { headers })
  fetchData()
}

onMounted(fetchData)

const handleColor2File = (e, target) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = img.width > 800 ? 800 / img.width : 1;
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      target.image_url_2 = canvas.toDataURL('image/jpeg', 0.85);
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
};

</script>

<template>
  <div class="d-flex justify-content-between align-items-center mb-4">
    <h2 class="fw-bold">ระบบจัดการหลังบ้าน (Backoffice)</h2>
    <span class="badge bg-dark fs-6">สิทธิ์ของคุณ: {{ role }}</span>
  </div>

  <!-- แจ้งเตือนสต็อกใกล้หมด -->
  <div v-if="products.some(p => p.stock < 15)" class="alert alert-danger d-flex justify-content-between align-items-center">
    <div>
      <i class="bi bi-exclamation-triangle-fill me-2"></i>
      <strong>แจ้งเตือนสต็อกใกล้หมด!</strong> มีสินค้า {{ products.filter(p => p.stock < 15).length }} รายการที่คงเหลือต่ำกว่า 15 ชิ้น
    </div>
    <button @click="activeTab = 'products'; lowStockOnly = true" class="btn btn-sm btn-danger">ดูเฉพาะสินค้าใกล้หมด</button>
  </div>

  <!-- เมนูแท็บ -->
  <ul class="nav nav-pills mb-4 gap-2 flex-wrap">
    <li v-if="isAdminOrSuper" class="nav-item">
      <button @click="activeTab = 'dashboard'" :class="['nav-link', activeTab === 'dashboard' ? 'active bg-dark' : 'text-dark border']">
        <i class="bi bi-graph-up-arrow me-1"></i>ภาพรวม & รายงาน
      </button>
    </li>
    <li class="nav-item">
      <button @click="activeTab = 'orders'" :class="['nav-link', activeTab === 'orders' ? 'active bg-dark' : 'text-dark border']">
        <i class="bi bi-box-seam me-1"></i>แพ็คของ & คำสั่งซื้อ ({{ orders.length }})
      </button>
    </li>
    <li class="nav-item">
      <button @click="activeTab = 'products'" :class="['nav-link', activeTab === 'products' ? 'active bg-dark' : 'text-dark border']">
        <i class="bi bi-tags me-1"></i>คลังสินค้า & รูปภาพ ({{ products.length }})
      </button>
    </li>
    <li v-if="isAdminOrSuper" class="nav-item">
      <button @click="activeTab = 'coupons'" :class="['nav-link', activeTab === 'coupons' ? 'active bg-dark' : 'text-dark border']">
        <i class="bi bi-percent me-1"></i>โปรโมชัน & ราคาส่ง
      </button>
    </li>
    <li v-if="isAdminOrSuper" class="nav-item">
      <button @click="activeTab = 'users'" :class="['nav-link', activeTab === 'users' ? 'active bg-dark' : 'text-dark border']">
        <i class="bi bi-people me-1"></i>ผู้ใช้งาน (RBAC)
      </button>
    </li>
    <li v-if="isAdminOrSuper" class="nav-item">
      <button @click="activeTab = 'logs'" :class="['nav-link', activeTab === 'logs' ? 'active bg-dark' : 'text-dark border']">
        <i class="bi bi-journal-text me-1"></i>Audit Logs
      </button>
    </li>
  </ul>

  <!-- TAB: DASHBOARD -->
  <div v-if="activeTab === 'dashboard' && isAdminOrSuper">
    <div class="row g-3 mb-4">
      <div class="col-md-3">
        <div class="card border-0 shadow-sm p-3 bg-primary text-white">
          <div class="small">รายได้สุทธิทั้งหมด</div>
          <h3 class="fw-bold mb-0">฿{{ Number(dashboard.net_revenue || 0).toLocaleString() }}</h3>
        </div>
      </div>
      <div class="col-md-3">
        <div class="card border-0 shadow-sm p-3 bg-success text-white">
          <div class="small">ออเดอร์ที่ชำระแล้ว (รอแพ็ค)</div>
          <h3 class="fw-bold mb-0">{{ dashboard.to_pack_orders || 0 }} รายการ</h3>
        </div>
      </div>
      <div class="col-md-3">
        <div class="card border-0 shadow-sm p-3 bg-warning text-dark">
          <div class="small">รอตรวจสอบการโอนเงิน</div>
          <h3 class="fw-bold mb-0">{{ dashboard.pending_orders || 0 }} รายการ</h3>
        </div>
      </div>
      <div class="col-md-3">
        <div class="card border-0 shadow-sm p-3 bg-danger text-white">
          <div class="small">ส่วนลดที่มอบให้ลูกค้า</div>
          <h3 class="fw-bold mb-0">฿{{ Number(dashboard.total_discounts || 0).toLocaleString() }}</h3>
        </div>
      </div>
    </div>

    <div class="card border-0 shadow-sm p-3 d-flex flex-row justify-content-between align-items-center">
      <div>
        <h5 class="fw-bold mb-1">ส่งออกรายงานสรุปยอดขายและคำสั่งซื้อ (Excel / CSV)</h5>
        <p class="text-muted small mb-0">สำหรับฝ่ายบัญชีและการตรวจสอบยอดขายรายเดือน</p>
      </div>
      <button v-if="isSuperAdmin" @click="exportSalesCSV" class="btn btn-success">
        <i class="bi bi-file-earmark-excel me-1"></i>ดาวน์โหลดไฟล์ CSV
      </button>
      <span v-else class="badge bg-secondary">สงวนสิทธิ์เฉพาะ SuperAdmin</span>
    </div>
  </div>

  <!-- TAB: ORDERS -->
  <div v-if="activeTab === 'orders'" class="card shadow-sm border-0 p-3">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h5 class="fw-bold mb-0">จัดการคำสั่งซื้อ การแพ็คสินค้า และเลขพัสดุ</h5>
      <div class="d-flex gap-2">
        <input v-model="orderSearch" placeholder="ค้นหา Order ID / ลูกค้า / Tracking..." class="form-control form-control-sm" style="width: 230px;">
        <select v-model="orderStatusFilter" class="form-select form-select-sm" style="width: 170px;">
          <option value="all">สถานะทั้งหมด</option>
          <option value="pending">รอชำระเงิน (pending)</option>
          <option value="paid">รอแพ็ค (paid)</option>
          <option value="shipped">จัดส่งแล้ว (shipped)</option>
          <option value="delivered">ส่งสำเร็จ (delivered)</option>
          <option value="cancelled">ยกเลิก (cancelled)</option>
        </select>
      </div>
    </div>

    <div class="table-responsive">
      <table class="table table-hover align-middle">
        <thead class="table-light">
          <tr>
            <th>Order</th>
            <th>ลูกค้า & ที่อยู่จัดส่ง</th>
            <th>รายการสินค้า</th>
            <th v-if="isAdminOrSuper">ยอดสุทธิ & สลิป</th>
            <th>เลขพัสดุ (Tracking)</th>
            <th>สถานะ & พิมพ์ใบปะหน้า</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in filteredOrders" :key="o.id">
            <td class="fw-bold">#{{ o.id }}<br><span class="badge bg-primary">{{ o.total_items }} ชิ้น</span></td>
            <td>
              <div class="fw-bold">{{ o.customer_name }}</div>
              <small class="text-muted d-block">{{ o.shipping_address }}</small>
              <span v-if="o.note" class="badge bg-warning text-dark mt-1">{{ o.note }}</span>
            </td>
            <td>
              <div v-for="it in o.items" :key="it.id" class="small">
                • {{ it.product_name }} (x{{ it.quantity }})
              </div>
            </td>
            <td v-if="isAdminOrSuper">
              <div class="fw-bold text-primary">฿{{ Number(o.total_amount).toLocaleString() }}</div>
              <button v-if="o.payment_slip" @click="selectedSlip = o.payment_slip" class="btn btn-outline-info btn-sm mt-1">
                <i class="bi bi-image me-1"></i>ดูสลิปโอนเงิน
              </button>
              <span v-else class="small text-muted">ยังไม่แนบสลิป</span>
            </td>
            <td style="width: 180px;">
              <input v-model="trackingInputs[o.id]" placeholder="กรอกเลขพัสดุ" class="form-control form-control-sm mb-1">
              <button @click="updateOrder(o.id, o.status)" class="btn btn-sm btn-outline-dark w-100">บันทึกเลขพัสดุ</button>
            </td>
            <td>
              <select v-model="o.status" @change="updateOrder(o.id, o.status)" class="form-select form-select-sm mb-1">
                <option value="pending">รอชำระเงิน (pending)</option>
                <option value="paid">ยืนยันยอดแล้ว/รอแพ็ค (paid)</option>
                <option value="shipped">จัดส่งแล้ว (shipped)</option>
                <option value="delivered">ส่งสำเร็จ (delivered)</option>
                <option v-if="isAdminOrSuper" value="cancelled">ยกเลิก (cancelled)</option>
              </select>
              <button @click="printPackingSlip(o)" class="btn btn-sm btn-secondary w-100">
                <i class="bi bi-printer me-1"></i>พิมพ์ใบปะหน้า
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- Modal ดูรูปสลิป -->
  <div v-if="selectedSlip" class="position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-75 d-flex justify-content-center align-items-center" style="z-index: 9999;" @click="selectedSlip = null">
    <div class="bg-white p-3 rounded text-center" @click.stop>
      <h6 class="fw-bold mb-2">หลักฐานการโอนเงิน</h6>
      <img :src="selectedSlip" style="max-height: 70vh; max-width: 90vw;">
      <div class="mt-2"><button @click="selectedSlip = null" class="btn btn-danger btn-sm">ปิดหน้าต่าง</button></div>
    </div>
  </div>

  <!-- TAB: PRODUCTS & IMAGES -->
  <div v-if="activeTab === 'products'">
    <div v-if="isAdminOrSuper" class="card shadow-sm border-0 p-3 mb-3 bg-light">
      <h6 class="fw-bold mb-2">เพิ่มหมวดหมู่สินค้าใหม่</h6>
      <form @submit.prevent="addCategory" class="row g-2">
        <div class="col-md-4"><input v-model="newCategory.name" placeholder="ชื่อหมวดหมู่ (เช่น ชุดทำงาน)" class="form-control form-control-sm" required></div>
        <div class="col-md-6"><input v-model="newCategory.description" placeholder="คำอธิบาย" class="form-control form-control-sm"></div>
        <div class="col-md-2"><button type="submit" class="btn btn-dark btn-sm w-100">+ เพิ่มหมวดหมู่</button></div>
      </form>
    </div>

    <div class="card shadow-sm border-0 p-3 mb-4">
      <h5 class="fw-bold mb-3"><i class="bi bi-plus-circle me-2"></i>เพิ่มสินค้าใหม่ & จัดการรูปภาพ</h5>
      <form @submit.prevent="addProduct" class="row g-3 align-items-center">
        <div class="col-md-9">
          <div class="row g-2">
            <div class="col-md-3">
              <label class="form-label small mb-1">หมวดหมู่</label>
              <select v-model="newProduct.category_id" class="form-select form-select-sm">
                <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </div>
            <div class="col-md-5">
              <label class="form-label small mb-1">ชื่อสินค้า*</label>
              <input v-model="newProduct.name" placeholder="เช่น เสื้อเชิ้ตผ้าซาติน" class="form-control form-control-sm" required>
            </div>
            <div class="col-md-2">
              <label class="form-label small mb-1">ราคา (บาท)*</label>
              <input v-model.number="newProduct.price" type="number" class="form-control form-control-sm" required>
            </div>
            <div class="col-md-2">
              <label class="form-label small mb-1">สต็อก (ชิ้น)*</label>
              <input v-model.number="newProduct.stock" type="number" class="form-control form-control-sm" required>
            </div>

            <div class="col-md-2">
              <label class="form-label small mb-1">ไซส์</label>
              <input v-model="newProduct.size" placeholder="S / M / L / XL" class="form-control form-control-sm">
            </div>
            <div class="col-md-2">
              <label class="form-label small mb-1">สี</label>
              <input v-model="newProduct.color" placeholder="ขาว / ดำ" class="form-control form-control-sm">
            </div>
            <div class="col-md-8">
              <label class="form-label small mb-1">รายละเอียดสินค้า</label>
              <input v-model="newProduct.description" placeholder="เนื้อผ้า จุดเด่น การดูแลรักษา..." class="form-control form-control-sm">
            </div>

            <div class="col-md-6">
              <label class="form-label small mb-1"><i class="bi bi-upload me-1"></i>อัปโหลดรูปภาพจากเครื่อง</label>
              <input type="file" accept="image/*" @change="e => handleProductImageUpload(e, newProduct)" class="form-control form-control-sm">
            </div>
            <div class="col-md-6">
              <label class="form-label small mb-1"><i class="bi bi-link-45deg me-1"></i>หรือวางลิงก์รูปภาพ (Image URL)</label>
              <input v-model="newProduct.image_url" placeholder="https://..." class="form-control form-control-sm">
              <div class="mt-2">
                <label class="form-label small fw-bold text-primary mb-1">รูปภาพสีที่ 2 (ถ้ามี 2 สี)</label>
                <div class="d-flex gap-2">
                  <input v-model="newProduct.image_url_2" placeholder="วางลิงก์รูปภาพสีที่ 2 (URL)..." class="form-control form-control-sm">
                  <input type="file" accept="image/*" @change="(e) => handleColor2File(e, newProduct)" class="form-control form-control-sm" style="max-width: 190px;">
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="col-md-3 text-center">
          <div class="border rounded p-2 bg-light mb-2" style="height: 140px; display: flex; align-items: center; justify-content: center;">
            <img v-if="newProduct.image_url" :src="newProduct.image_url" style="max-height: 125px; max-width: 100%; object-fit: contain;">
            <span v-else class="text-muted small"><i class="bi bi-image fs-3 d-block"></i>ตัวอย่างรูปสินค้า</span>
          </div>
          <div class="d-flex gap-1">
            <button v-if="newProduct.image_url" type="button" @click="newProduct.image_url = ''" class="btn btn-outline-secondary btn-sm">ลบรูป</button>
            <button type="submit" class="btn btn-success btn-sm flex-fill fw-bold">บันทึกสินค้า</button>
          </div>
        </div>
      </form>
    </div>

    <!-- ตารางรายการสินค้าในคลัง พร้อมปุ่มจัดการครบ 4 ปุ่ม -->
    <div class="card shadow-sm border-0 p-3">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h5 class="fw-bold mb-0">รายการสินค้าในคลัง ({{ filteredProducts.length }})</h5>
        <div class="d-flex align-items-center gap-3">
          <div class="form-check form-switch mb-0">
            <input v-model="lowStockOnly" class="form-check-input" type="checkbox" id="lowStockCheck">
            <label class="form-check-label small text-danger fw-bold" for="lowStockCheck">เฉพาะสินค้าใกล้หมด (&lt; 15 ชิ้น)</label>
          </div>
          <input v-model="productSearch" placeholder="ค้นหาชื่อสินค้า / หมวดหมู่..." class="form-control form-control-sm" style="width: 220px;">
        </div>
      </div>

      <div class="table-responsive">
        <table class="table table-hover align-middle">
          <thead class="table-light">
            <tr>
              <th>รูปภาพ</th>
              <th>ชื่อสินค้า & รายละเอียด</th>
              <th>หมวดหมู่</th>
              <th>ราคา</th>
              <th>คงเหลือ</th>
              <th>จัดการสต็อก (เพิ่ม-ลด) / แก้ไข / ลบ</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in filteredProducts" :key="p.id" :class="{ 'table-danger': p.stock < 15 }">
              <td style="width: 80px;">
                <img :src="p.image_url || 'https://via.placeholder.com/80'" class="rounded border" style="width: 65px; height: 65px; object-fit: cover;">
              </td>
              <td>
                <div class="fw-bold">{{ p.name }}</div>
                <small class="text-muted">ไซส์: {{ p.size }} | สี: {{ p.color }}</small>
              </td>
              <td><span class="badge bg-secondary">{{ p.category_name }}</span></td>
              <td class="fw-bold text-primary">฿{{ Number(p.price).toLocaleString() }}</td>
              <td class="fw-bold">{{ p.stock }} ชิ้น</td>
              <td>
                <div class="d-flex gap-1 flex-wrap">
                  <button @click="restockProduct(p)" class="btn btn-sm btn-outline-success" title="เติมสินค้าเข้าคลัง">
                    <i class="bi bi-plus-lg"></i> เพิ่มสต็อก
                  </button>
                  <button @click="deductStockProduct(p)" :disabled="p.stock <= 0" class="btn btn-sm btn-outline-warning text-dark" title="ตัดสินค้าออกจากคลัง">
                    <i class="bi bi-dash-lg"></i> ลดสต็อก
                  </button>
                  <button @click="openEditModal(p)" class="btn btn-sm btn-outline-primary" title="แก้ไขสินค้าและรูปภาพ">
                    <i class="bi bi-pencil-square"></i> แก้ไข
                  </button>
                  <button @click="deleteProduct(p)" class="btn btn-sm btn-outline-danger" title="ลบสินค้าออกจากระบบ">
                    <i class="bi bi-trash"></i> ลบ
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- MODAL แก้ไขสินค้า & เปลี่ยนรูปภาพ -->
  <div v-if="editingProduct" class="position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-75 d-flex justify-content-center align-items-center" style="z-index: 9999;" @click="editingProduct = null">
    <div class="bg-white p-4 rounded shadow-lg" style="width: 650px; max-width: 95vw;" @click.stop>
      <div class="d-flex justify-content-between align-items-center mb-3">
        <h5 class="fw-bold mb-0"><i class="bi bi-pencil-square me-2"></i>แก้ไขสินค้า #{{ editingProduct.id }}</h5>
        <button @click="editingProduct = null" class="btn-close"></button>
      </div>
      
      <form @submit.prevent="saveEditProduct" class="row g-3">
        <div class="col-md-4 text-center">
          <div class="border rounded p-2 bg-light mb-2" style="height: 160px; display: flex; align-items: center; justify-content: center;">
            <img v-if="editingProduct.image_url" :src="editingProduct.image_url" style="max-height: 145px; max-width: 100%; object-fit: contain;">
            <span v-else class="text-muted small">ไม่มีรูปภาพ</span>
          </div>
          <label class="btn btn-sm btn-outline-primary w-100 mb-1">
            <i class="bi bi-upload me-1"></i>เปลี่ยนรูปจากเครื่อง
            <input type="file" accept="image/*" @change="e => handleProductImageUpload(e, editingProduct)" hidden>
          </label>
          <button v-if="editingProduct.image_url" type="button" @click="editingProduct.image_url = ''" class="btn btn-sm btn-outline-danger w-100">
            ลบรูปภาพออก
          </button>
        </div>

        <div class="col-md-8">
          <div class="row g-2">
            <div class="col-12">
              <label class="form-label small mb-1">ชื่อสินค้า</label>
              <input v-model="editingProduct.name" class="form-control form-control-sm" required>
            </div>
            <div class="col-md-6">
              <label class="form-label small mb-1">หมวดหมู่</label>
              <select v-model="editingProduct.category_id" class="form-select form-select-sm">
                <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </div>
            <div class="col-md-3">
              <label class="form-label small mb-1">ราคา (บาท)</label>
              <input v-model.number="editingProduct.price" type="number" class="form-control form-control-sm" required>
            </div>
            <div class="col-md-3">
              <label class="form-label small mb-1">สต็อก (ชิ้น)</label>
              <input v-model.number="editingProduct.stock" type="number" class="form-control form-control-sm" required>
            </div>
            <div class="col-md-6">
              <label class="form-label small mb-1">ไซส์</label>
              <input v-model="editingProduct.size" class="form-control form-control-sm">
            </div>
            <div class="col-md-6">
              <label class="form-label small mb-1">สี</label>
              <input v-model="editingProduct.color" class="form-control form-control-sm">
            </div>
            <div class="col-12">
              <label class="form-label small mb-1">ลิงก์รูปภาพ (URL)</label>
              <input v-model="editingProduct.image_url" class="form-control form-control-sm" placeholder="https://...">
            </div>
            <div class="col-12">
              
              <div class="mb-3 p-2 border rounded bg-light">
                <label class="form-label fw-bold small mb-1 text-primary">
                  <i class="bi bi-images me-1"></i>รูปภาพสีที่ 2 (สำหรับตัวเลือกสีที่ 2)
                </label>
                <div class="d-flex gap-2 align-items-center">
                  <img v-if="editingProduct.image_url_2" :src="editingProduct.image_url_2" class="rounded border bg-white" style="width: 48px; height: 48px; object-fit: cover;">
                  <div class="flex-grow-1">
                    <input v-model="editingProduct.image_url_2" placeholder="วางลิงก์รูปภาพสีที่ 2 (URL)..." class="form-control form-control-sm mb-1">
                    <input type="file" accept="image/*" @change="(e) => handleColor2File(e, editingProduct)" class="form-control form-control-sm">
                  </div>
                  <button v-if="editingProduct.image_url_2" type="button" @click="editingProduct.image_url_2 = ''" class="btn btn-sm btn-outline-danger">ลบ</button>
                </div>
              </div>
              <label class="form-label">รายละเอียดสินค้า</label>
              <textarea v-model="editingProduct.description" rows="2" class="form-control form-control-sm"></textarea>
            </div>
          </div>
        </div>

        <div class="col-12 text-end border-top pt-3">
          <button type="button" @click="editingProduct = null" class="btn btn-secondary btn-sm me-2">ยกเลิก</button>
          <button type="submit" class="btn btn-primary btn-sm px-4 fw-bold">บันทึกการเปลี่ยนแปลง</button>
        </div>
      </form>
    </div>
  </div>

  <!-- TAB: PROMOTIONS & BULK CONFIG -->
  <div v-if="activeTab === 'coupons' && isAdminOrSuper">
    <div class="card shadow-sm border-0 p-3 mb-4 border-start border-4 border-warning">
      <div class="d-flex justify-content-between align-items-center mb-2">
        <h5 class="fw-bold mb-0">ตั้งค่าส่วนลดซื้อจำนวนมากอัตโนมัติ (Bulk Tier Pricing)</h5>
        <span v-if="!isSuperAdmin" class="badge bg-secondary">ดูได้อย่างเดียว (แก้ไขได้เฉพาะ SuperAdmin)</span>
      </div>
      <div class="row g-3 align-items-end">
        <div class="col-md-2">
          <label class="form-label small">ขั้นที่ 1 (จำนวนชิ้น)</label>
          <input v-model.number="bulkSettings.tier1_qty" :disabled="!isSuperAdmin" type="number" class="form-control">
        </div>
        <div class="col-md-2">
          <label class="form-label small">ขั้นที่ 1 (ลด %)</label>
          <input v-model.number="bulkSettings.tier1_discount" :disabled="!isSuperAdmin" type="number" class="form-control">
        </div>
        <div class="col-md-2">
          <label class="form-label small">ขั้นที่ 2 (จำนวนชิ้น)</label>
          <input v-model.number="bulkSettings.tier2_qty" :disabled="!isSuperAdmin" type="number" class="form-control">
        </div>
        <div class="col-md-2">
          <label class="form-label small">ขั้นที่ 2 (ลด %)</label>
          <input v-model.number="bulkSettings.tier2_discount" :disabled="!isSuperAdmin" type="number" class="form-control">
        </div>
        <div class="col-md-4">
          <button v-if="isSuperAdmin" @click="saveBulkSettings" class="btn btn-warning fw-bold w-100">บันทึกเรทราคาส่ง</button>
        </div>
      </div>
    </div>

    <div class="card shadow-sm border-0 p-3 mb-4">
      <h5 class="fw-bold mb-3">สร้างโค้ดส่วนลดใหม่</h5>
      <form @submit.prevent="addCoupon" class="row g-2">
        <div class="col-md-3"><input v-model="newCoupon.code" placeholder="รหัสโค้ด (เช่น VIP20)" class="form-control text-uppercase" required></div>
        <div class="col-md-3">
          <select v-model="newCoupon.discount_type" class="form-select">
            <option value="percent">ลดเป็นเปอร์เซ็นต์ (%)</option>
            <option value="fixed">ลดเป็นจำนวนเงิน (บาท)</option>
          </select>
        </div>
        <div class="col-md-2"><input v-model.number="newCoupon.discount_value" type="number" placeholder="มูลค่าส่วนลด" class="form-control" required></div>
        <div class="col-md-2"><input v-model.number="newCoupon.min_spend" type="number" placeholder="ยอดขั้นต่ำ" class="form-control"></div>
        <div class="col-md-2"><button type="submit" class="btn btn-primary w-100">สร้างคูปอง</button></div>
      </form>
    </div>

    <div class="card shadow-sm border-0 p-3">
      <table class="table align-middle">
        <thead class="table-light"><tr><th>รหัสคูปอง</th><th>ประเภท</th><th>ส่วนลด</th><th>ยอดขั้นต่ำ</th><th>จัดการ</th></tr></thead>
        <tbody>
          <tr v-for="c in coupons" :key="c.id">
            <td class="fw-bold text-danger">{{ c.code }}</td>
            <td>{{ c.discount_type }}</td>
            <td>{{ c.discount_type === 'percent' ? `${c.discount_value}%` : `฿${c.discount_value}` }}</td>
            <td>฿{{ c.min_spend }}</td>
            <td><button @click="deleteCoupon(c.id)" class="btn btn-sm btn-outline-danger">ลบ</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- TAB: USERS -->
  <div v-if="activeTab === 'users' && isAdminOrSuper" class="card shadow-sm border-0 p-3">
    <h5 class="fw-bold mb-3">จัดการผู้ใช้งานและสิทธิ์ (RBAC)</h5>
    <table class="table align-middle">
      <thead class="table-light"><tr><th>Username</th><th>ชื่อ-นามสกุล</th><th>ระดับสิทธิ์</th><th>สถานะบัญชี</th></tr></thead>
      <tbody>
        <tr v-for="u in users" :key="u.id">
          <td>{{ u.username }}</td>
          <td>{{ u.full_name }}</td>
          <td>
            <select v-model="u.role" @change="changeRole(u.id, u.role)" :disabled="!isSuperAdmin" class="form-select form-select-sm w-auto">
              <option value="SuperAdmin">SuperAdmin</option>
              <option value="Admin">Admin</option>
              <option value="staff">staff</option>
              <option value="customer">customer</option>
            </select>
          </td>
          <td>
            <button v-if="u.role !== 'SuperAdmin'" @click="toggleBan(u)" :class="['btn btn-sm', u.is_banned ? 'btn-danger' : 'btn-outline-secondary']">
              {{ u.is_banned ? 'ถูกระงับ (คลิกเพื่อปลด)' : 'ปกติ (คลิกเพื่อระงับ)' }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- TAB: AUDIT LOGS -->
  <div v-if="activeTab === 'logs' && isAdminOrSuper" class="card shadow-sm border-0 p-3">
    <h5 class="fw-bold mb-3">บันทึกประวัติการทำงานในระบบ (Audit Logs)</h5>
    <div class="table-responsive">
      <table class="table table-sm table-striped">
        <thead><tr><th>เวลา</th><th>ผู้ดำเนินการ</th><th>Role</th><th>กิจกรรม</th><th>รายละเอียด</th></tr></thead>
        <tbody>
          <tr v-for="l in auditLogs" :key="l.id">
            <td class="small">{{ new Date(l.created_at).toLocaleString('th-TH') }}</td>
            <td class="fw-bold">{{ l.username }}</td>
            <td><span class="badge bg-secondary">{{ l.role }}</span></td>
            <td><code>{{ l.action }}</code></td>
            <td class="small">{{ l.details }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>