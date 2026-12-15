<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'

const products = ref([])
const categories = ref([])
const orders = ref([])
const activeTab = ref('products')
const searchQuery = ref('')
const showLowStockOnly = ref(false)
const newCategoryName = ref('')

const newProduct = ref({
  category_id: 1,
  name: '',
  description: '',
  price: '',
  stock: 10,
  size: 'S / M / L',
  color: '',
  image_url: '',
  image_url_2: ''
})

const editingProduct = ref(null)
const isSaving = ref(false)

// แนบ Authorization Header (เผื่อกรณี Backend ตรวจ Token)
const getAuthHeaders = () => {
  const token = localStorage.getItem('token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

const loadData = async () => {
  try {
    const [prodRes, catRes] = await Promise.all([
      axios.get('http://localhost:5000/api/products'),
      axios.get('http://localhost:5000/api/categories')
    ])
    products.value = prodRes.data
    categories.value = catRes.data
    if (categories.value.length > 0 && !categories.value.some(c => c.id === newProduct.value.category_id)) {
      newProduct.value.category_id = categories.value[0].id
    }
  } catch (err) {
    console.error('โหลดข้อมูลไม่สำเร็จ:', err)
  }

  try {
    const ordRes = await axios.get('http://localhost:5000/api/orders', { headers: getAuthHeaders() })
    orders.value = ordRes.data
  } catch (e) {
    orders.value = []
  }
}

onMounted(loadData)

const filteredProducts = computed(() => {
  return products.value.filter(p => {
    const matchSearch = !searchQuery.value ||
      p.name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      (p.category_name && p.category_name.toLowerCase().includes(searchQuery.value.toLowerCase()))
    const matchLowStock = !showLowStockOnly.value || Number(p.stock) < 15
    return matchSearch && matchLowStock
  })
})

const handleImageUpload = (event, targetObj, fieldName) => {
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
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      targetObj[fieldName] = canvas.toDataURL('image/jpeg', 0.85)
    }
    img.src = e.target.result
  }
  reader.readAsDataURL(file)
}

// เพิ่มหมวดหมู่ใหม่
const addCategory = async () => {
  if (!newCategoryName.value.trim()) {
    alert('กรุณากรอกชื่อหมวดหมู่ก่อนกดเพิ่ม')
    return
  }
  try {
    const res = await axios.post(
      'http://localhost:5000/api/categories',
      { name: newCategoryName.value.trim() },
      { headers: getAuthHeaders() }
    )
    newCategoryName.value = ''
    await loadData()
    if (res.data?.id) newProduct.value.category_id = res.data.id
    alert('เพิ่มหมวดหมู่ใหม่เรียบร้อยแล้ว!')
  } catch (err) {
    alert('เพิ่มหมวดหมู่ไม่สำเร็จ: ' + (err.response?.data?.error || err.message))
  }
}

const deleteCategory = async (id) => {
  if (!confirm('ยืนยันการลบหมวดหมู่นี้?')) return
  try {
    await axios.delete(`http://localhost:5000/api/categories/${id}`, { headers: getAuthHeaders() })
    await loadData()
  } catch (err) {
    alert('ลบหมวดหมู่ไม่สำเร็จ: ' + (err.response?.data?.error || err.message))
  }
}

// เพิ่มสินค้าใหม่
const addProduct = async () => {
  if (!newProduct.value.name.trim()) {
    alert('กรุณากรอกชื่อสินค้า')
    return
  }
  if (newProduct.value.price === '' || Number(newProduct.value.price) < 0) {
    alert('กรุณากรอกราคาสินค้าให้ถูกต้อง')
    return
  }
  isSaving.value = true
  try {
    await axios.post(
      'http://localhost:5000/api/products',
      {
        ...newProduct.value,
        price: Number(newProduct.value.price),
        stock: Number(newProduct.value.stock || 0)
      },
      { headers: getAuthHeaders() }
    )
    alert('เพิ่มสินค้าใหม่เรียบร้อยแล้ว!')
    newProduct.value = {
      category_id: categories.value[0]?.id || 1,
      name: '',
      description: '',
      price: '',
      stock: 10,
      size: 'S / M / L',
      color: '',
      image_url: '',
      image_url_2: ''
    }
    await loadData()
  } catch (err) {
    console.error(err)
    alert('เพิ่มสินค้าไม่สำเร็จ: ' + (err.response?.data?.error || err.message))
  } finally {
    isSaving.value = false
  }
}

const openEditModal = (product) => {
  editingProduct.value = {
    ...product,
    image_url: product.image_url || '',
    image_url_2: product.image_url_2 || ''
  }
}

const saveEditProduct = async () => {
  if (!editingProduct.value) return
  isSaving.value = true
  try {
    await axios.put(
      `http://localhost:5000/api/products/${editingProduct.value.id}`,
      {
        ...editingProduct.value,
        price: Number(editingProduct.value.price),
        stock: Number(editingProduct.value.stock)
      },
      { headers: getAuthHeaders() }
    )
    alert('บันทึกการเปลี่ยนแปลงเรียบร้อยแล้ว!')
    editingProduct.value = null
    await loadData()
  } catch (err) {
    console.error(err)
    alert('บันทึกข้อมูลไม่สำเร็จ: ' + (err.response?.data?.error || err.message))
  } finally {
    isSaving.value = false
  }
}

const quickAddStock = async (product) => {
  try {
    await axios.put(
      `http://localhost:5000/api/products/${product.id}`,
      { ...product, stock: Number(product.stock) + 10 },
      { headers: getAuthHeaders() }
    )
    await loadData()
  } catch (err) {
    alert('อัปเดตสต็อกไม่สำเร็จ')
  }
}

const deleteProduct = async (id) => {
  if (!confirm('ยืนยันการลบสินค้านี้หรือไม่?')) return
  try {
    await axios.delete(`http://localhost:5000/api/products/${id}`, { headers: getAuthHeaders() })
    await loadData()
  } catch (err) {
    alert('ลบสินค้าไม่สำเร็จ')
  }
}
</script>

<template>
  <div class="pb-5">
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h4 class="fw-bold mb-0"><i class="bi bi-shop text-warning me-2"></i>ระบบจัดการร้านค้า (Admin Dashboard)</h4>
      <div class="btn-group">
        <button @click="activeTab = 'products'" :class="['btn', activeTab === 'products' ? 'btn-dark' : 'btn-outline-dark']">
          <i class="bi bi-box-seam me-1"></i>จัดการสินค้า ({{ products.length }})
        </button>
        <button @click="activeTab = 'categories'" :class="['btn', activeTab === 'categories' ? 'btn-dark' : 'btn-outline-dark']">
          <i class="bi bi-tags me-1"></i>จัดการหมวดหมู่ ({{ categories.length }})
        </button>
        <button @click="activeTab = 'orders'" :class="['btn', activeTab === 'orders' ? 'btn-dark' : 'btn-outline-dark']">
          <i class="bi bi-receipt me-1"></i>รายการสั่งซื้อ ({{ orders.length }})
        </button>
      </div>
    </div>

    <!-- แท็บจัดการหมวดหมู่ -->
    <div v-if="activeTab === 'categories'" class="card border-0 shadow-sm p-4 mb-4">
      <h6 class="fw-bold text-primary mb-3"><i class="bi bi-tags-fill me-2"></i>เพิ่ม / จัดการหมวดหมู่สินค้า</h6>
      <div class="input-group mb-4" style="max-width: 500px;">
        <input v-model="newCategoryName" @keyup.enter="addCategory" placeholder="พิมพ์ชื่อหมวดหมู่ใหม่ เช่น เดรส, กระโปรง, เครื่องประดับ..." class="form-control">
        <button type="button" @click="addCategory" class="btn btn-primary fw-bold px-4">
          <i class="bi bi-plus-lg me-1"></i>เพิ่มหมวดหมู่
        </button>
      </div>

      <div class="d-flex flex-wrap gap-2">
        <div v-for="c in categories" :key="c.id" class="badge bg-light text-dark border p-2 px-3 d-flex align-items-center gap-2 fs-6">
          <span>{{ c.name }}</span>
          <button type="button" @click="deleteCategory(c.id)" class="btn-close" style="font-size: 0.65rem;" title="ลบหมวดหมู่"></button>
        </div>
      </div>
    </div>

    <!-- แท็บจัดการสินค้า -->
    <div v-if="activeTab === 'products'">
      <!-- กล่องเพิ่มสินค้าใหม่ -->
      <div class="card border-0 shadow-sm p-4 mb-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
          <h6 class="fw-bold text-success mb-0"><i class="bi bi-plus-circle-fill me-2"></i>เพิ่มสินค้าใหม่เข้าหน้าร้าน</h6>
          <!-- เพิ่มหมวดหมู่ด่วนได้จากหน้านี้ทันที -->
          <div class="input-group input-group-sm" style="max-width: 340px;">
            <input v-model="newCategoryName" @keyup.enter="addCategory" placeholder="เพิ่มหมวดหมู่ใหม่ด่วน..." class="form-control">
            <button type="button" @click="addCategory" class="btn btn-outline-primary fw-bold">+ หมวดหมู่</button>
          </div>
        </div>

        <div class="row g-3">
          <div class="col-lg-8">
            <div class="row g-2">
              <div class="col-md-6">
                <label class="form-label small fw-bold">ชื่อสินค้า *</label>
                <input v-model="newProduct.name" placeholder="เช่น กางเกงยีนส์ขากว้างแต่งโบว์" class="form-control">
              </div>
              <div class="col-md-3">
                <label class="form-label small fw-bold">หมวดหมู่</label>
                <select v-model="newProduct.category_id" class="form-select">
                  <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                </select>
              </div>
              <div class="col-md-3">
                <label class="form-label small fw-bold">ราคา (บาท) *</label>
                <input v-model="newProduct.price" type="number" step="0.01" placeholder="399" class="form-control">
              </div>

              <div class="col-md-3">
                <label class="form-label small fw-bold">สต็อก (ชิ้น)</label>
                <input v-model="newProduct.stock" type="number" placeholder="10" class="form-control">
              </div>
              <div class="col-md-4">
                <label class="form-label small fw-bold">ไซส์ (คั่นด้วย /)</label>
                <input v-model="newProduct.size" placeholder="S / M / L / XL" class="form-control">
              </div>
              <div class="col-md-5">
                <label class="form-label small fw-bold">สี (ถ้ามี 2 สีให้คั่นด้วย /)</label>
                <input v-model="newProduct.color" placeholder="เช่น สีฟ้าอ่อน / สีดำ" class="form-control">
              </div>

              <div class="col-12">
                <label class="form-label small fw-bold">รายละเอียดสินค้า</label>
                <textarea v-model="newProduct.description" rows="2" placeholder="เนื้อผ้า จุดเด่น การดูแลรักษา..." class="form-control"></textarea>
              </div>

              <!-- รูปภาพสีที่ 1 -->
              <div class="col-md-6">
                <div class="p-2 border rounded bg-light">
                  <label class="form-label small fw-bold mb-1">รูปภาพหลัก (สีที่ 1)</label>
                  <input v-model="newProduct.image_url" placeholder="วางลิงก์รูปภาพหลัก (URL)" class="form-control form-control-sm mb-1">
                  <input type="file" accept="image/*" @change="(e) => handleImageUpload(e, newProduct, 'image_url')" class="form-control form-control-sm">
                </div>
              </div>

              <!-- รูปภาพสีที่ 2 -->
              <div class="col-md-6">
                <div class="p-2 border rounded bg-light">
                  <label class="form-label small fw-bold text-primary mb-1">รูปภาพสีที่ 2 (ถ้ามี 2 สี)</label>
                  <input v-model="newProduct.image_url_2" placeholder="วางลิงก์รูปภาพสีที่ 2 (URL)" class="form-control form-control-sm mb-1">
                  <input type="file" accept="image/*" @change="(e) => handleImageUpload(e, newProduct, 'image_url_2')" class="form-control form-control-sm">
                </div>
              </div>
            </div>
          </div>

          <!-- ตัวอย่างรูปสินค้า & ปุ่มบันทึก -->
          <div class="col-lg-4 d-flex flex-column justify-content-between">
            <div class="border rounded bg-light p-2 text-center mb-3">
              <div class="small text-muted mb-2">ตัวอย่างรูปสินค้า (สีที่ 1 / สีที่ 2)</div>
              <div class="d-flex justify-content-center gap-2">
                <div class="border rounded bg-white overflow-hidden d-flex align-items-center justify-content-center" style="width: 110px; height: 130px;">
                  <img v-if="newProduct.image_url" :src="newProduct.image_url" class="w-100 h-100" style="object-fit: cover;">
                  <span v-else class="small text-muted">สีที่ 1</span>
                </div>
                <div class="border rounded bg-white overflow-hidden d-flex align-items-center justify-content-center" style="width: 110px; height: 130px;">
                  <img v-if="newProduct.image_url_2" :src="newProduct.image_url_2" class="w-100 h-100" style="object-fit: cover;">
                  <span v-else class="small text-muted">สีที่ 2</span>
                </div>
              </div>
            </div>

            <button type="button" @click="addProduct" :disabled="isSaving" class="btn btn-success btn-lg w-100 fw-bold">
              <i class="bi bi-plus-lg me-1"></i>{{ isSaving ? 'กำลังบันทึก...' : 'เพิ่มสินค้าลงหน้าร้าน' }}
            </button>
          </div>
        </div>
      </div>

      <!-- รายการสินค้าทั้งหมด -->
      <div class="card border-0 shadow-sm p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h6 class="fw-bold mb-0">รายการสินค้าในร้าน ({{ filteredProducts.length }} รายการ)</h6>
          <div class="d-flex align-items-center gap-3">
            <div class="form-check form-switch mb-0">
              <input v-model="showLowStockOnly" class="form-check-input" type="checkbox" id="lowStockSwitch">
              <label class="form-check-label small text-danger fw-bold" for="lowStockSwitch">เฉพาะสินค้าใกล้หมด (&lt; 15 ชิ้น)</label>
            </div>
            <input v-model="searchQuery" placeholder="ค้นหาชื่อสินค้า / หมวดหมู่..." class="form-control form-control-sm" style="width: 240px;">
          </div>
        </div>

        <div class="table-responsive">
          <table class="table table-hover align-middle">
            <thead class="table-light small">
              <tr>
                <th>รูปภาพ (2 สี)</th>
                <th>ข้อมูลสินค้า</th>
                <th>ราคา</th>
                <th>สต็อกคงเหลือ</th>
                <th class="text-end">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in filteredProducts" :key="p.id">
                <td style="width: 120px;">
                  <div class="d-flex gap-1">
                    <img :src="p.image_url || 'https://via.placeholder.com/60'" class="rounded border" style="width: 52px; height: 52px; object-fit: cover;">
                    <img v-if="p.image_url_2" :src="p.image_url_2" class="rounded border border-primary" style="width: 52px; height: 52px; object-fit: cover;" title="รูปสีที่ 2">
                  </div>
                </td>
                <td>
                  <div class="fw-bold">{{ p.name }}</div>
                  <div class="small text-muted">หมวดหมู่: {{ p.category_name || '-' }} | ไซส์: {{ p.size }} | สี: {{ p.color }}</div>
                </td>
                <td class="fw-bold text-danger">฿{{ Number(p.price).toLocaleString() }}</td>
                <td>
                  <span :class="['badge', p.stock < 15 ? 'bg-danger' : 'bg-success']">{{ p.stock }} ชิ้น</span>
                </td>
                <td class="text-end">
                  <div class="d-flex justify-content-end gap-1">
                    <button type="button" @click="quickAddStock(p)" class="btn btn-sm btn-outline-success">+ เพิ่มสต็อก</button>
                    <button type="button" @click="openEditModal(p)" class="btn btn-sm btn-outline-primary"><i class="bi bi-pencil-square me-1"></i>แก้ไข</button>
                    <button type="button" @click="deleteProduct(p.id)" class="btn btn-sm btn-outline-danger"><i class="bi bi-trash me-1"></i>ลบ</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- แท็บรายการสั่งซื้อ -->
    <div v-if="activeTab === 'orders'" class="card border-0 shadow-sm p-4">
      <h6 class="fw-bold mb-3">รายการคำสั่งซื้อทั้งหมด</h6>
      <div v-if="orders.length === 0" class="text-center text-muted py-4">ยังไม่มีรายการสั่งซื้อ</div>
      <div v-else class="table-responsive">
        <table class="table table-bordered small align-middle">
          <thead class="table-light">
            <tr>
              <th>รหัสออเดอร์</th>
              <th>ลูกค้า</th>
              <th>ยอดรวม</th>
              <th>สถานะ</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in orders" :key="o.id">
              <td>#{{ o.id }}</td>
              <td>{{ o.customer_name || 'ลูกค้าทั่วไป' }}</td>
              <td class="fw-bold text-danger">฿{{ Number(o.total_price || 0).toLocaleString() }}</td>
              <td><span class="badge bg-info text-dark">{{ o.status || 'รอดำเนินการ' }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal แก้ไขสินค้า -->
    <div v-if="editingProduct" class="modal d-block" tabindex="-1" style="background: rgba(0,0,0,0.55); z-index: 1050;">
      <div class="modal-dialog modal-lg modal-dialog-centered">
        <div class="modal-content border-0 shadow-lg">
          <div class="modal-header">
            <h5 class="modal-title fw-bold"><i class="bi bi-pencil-square me-2"></i>แก้ไขสินค้า #{{ editingProduct.id }}</h5>
            <button type="button" class="btn-close" @click="editingProduct = null"></button>
          </div>
          <div class="modal-body">
            <div class="row g-3">
              <div class="col-md-4">
                <div class="border rounded p-2 text-center bg-light mb-2">
                  <div class="small fw-bold mb-1">รูปภาพสีที่ 1 (หลัก)</div>
                  <img :src="editingProduct.image_url || 'https://via.placeholder.com/200'" class="rounded border bg-white mb-2" style="width: 100%; height: 150px; object-fit: cover;">
                  <label class="btn btn-sm btn-outline-primary w-100 mb-1">
                    <i class="bi bi-upload me-1"></i>เปลี่ยนรูปสีที่ 1
                    <input type="file" accept="image/*" hidden @change="(e) => handleImageUpload(e, editingProduct, 'image_url')">
                  </label>
                </div>

                <div class="border border-primary rounded p-2 text-center bg-light">
                  <div class="small fw-bold text-primary mb-1">รูปภาพสีที่ 2</div>
                  <img :src="editingProduct.image_url_2 || 'https://via.placeholder.com/200?text=Color+2'" class="rounded border bg-white mb-2" style="width: 100%; height: 150px; object-fit: cover;">
                  <label class="btn btn-sm btn-primary w-100 mb-1">
                    <i class="bi bi-upload me-1"></i>อัปโหลดรูปสีที่ 2
                    <input type="file" accept="image/*" hidden @change="(e) => handleImageUpload(e, editingProduct, 'image_url_2')">
                  </label>
                  <button v-if="editingProduct.image_url_2" type="button" @click="editingProduct.image_url_2 = ''" class="btn btn-sm btn-outline-danger w-100">
                    ลบรูปสีที่ 2
                  </button>
                </div>
              </div>

              <div class="col-md-8">
                <div class="mb-2">
                  <label class="form-label small fw-bold">ชื่อสินค้า</label>
                  <input v-model="editingProduct.name" class="form-control">
                </div>

                <div class="row g-2 mb-2">
                  <div class="col-md-5">
                    <label class="form-label small fw-bold">หมวดหมู่</label>
                    <select v-model="editingProduct.category_id" class="form-select">
                      <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                    </select>
                  </div>
                  <div class="col-md-4">
                    <label class="form-label small fw-bold">ราคา (บาท)</label>
                    <input v-model="editingProduct.price" type="number" step="0.01" class="form-control">
                  </div>
                  <div class="col-md-3">
                    <label class="form-label small fw-bold">สต็อก (ชิ้น)</label>
                    <input v-model="editingProduct.stock" type="number" class="form-control">
                  </div>
                </div>

                <div class="row g-2 mb-2">
                  <div class="col-md-6">
                    <label class="form-label small fw-bold">ไซส์</label>
                    <input v-model="editingProduct.size" class="form-control">
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small fw-bold">สี (คั่นด้วย / เช่น สีฟ้าอ่อน / สีดำ)</label>
                    <input v-model="editingProduct.color" class="form-control">
                  </div>
                </div>

                <div class="mb-2">
                  <label class="form-label small fw-bold">ลิงก์รูปภาพสีที่ 1 (URL)</label>
                  <input v-model="editingProduct.image_url" placeholder="https://..." class="form-control form-control-sm">
                </div>

                <div class="mb-2">
                  <label class="form-label small fw-bold text-primary">ลิงก์รูปภาพสีที่ 2 (URL)</label>
                  <input v-model="editingProduct.image_url_2" placeholder="วางลิงก์รูปภาพสีที่ 2 (URL)..." class="form-control form-control-sm">
                </div>

                <div>
                  <label class="form-label small fw-bold">รายละเอียดสินค้า</label>
                  <textarea v-model="editingProduct.description" rows="3" class="form-control"></textarea>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="editingProduct = null">ยกเลิก</button>
            <button type="button" :disabled="isSaving" class="btn btn-primary fw-bold px-4" @click="saveEditProduct">
              {{ isSaving ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>