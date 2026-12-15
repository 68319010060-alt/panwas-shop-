<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const product = ref(null)
const relatedProducts = ref([])
const activeImageIndex = ref(0)
const selectedColor = ref('')
const selectedSize = ref('')
const quantity = ref(1)
const isFavorite = ref(false)
const favCount = ref(42)
const sizeUnit = ref('inch')
const sizeChartRef = ref(null)

// สร้างรายการสีพร้อมรูปภาพประจำสี (ดึง image_url_2 จากฐานข้อมูลจริง)
const colorVariants = computed(() => {
  if (!product.value) return []
  const rawColors = product.value.color
    ? product.value.color.split(/[/,]+/).map(s => s.trim()).filter(Boolean)
    : ['มาตรฐาน']

  const mainImg = product.value.image_url || 'https://via.placeholder.com/600?text=No+Image'
  const secondImg = product.value.image_url_2

  return rawColors.map((colorName, idx) => {
    let img = mainImg
    if (idx === 1) {
      if (secondImg && secondImg.trim() !== '') {
        img = secondImg
      } else if (colorName.includes('ดำ') || colorName.toLowerCase().includes('black')) {
        img = 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&q=80'
      }
    }
    return { name: colorName, image: img }
  })
})

const sizeOptions = computed(() => {
  if (!product.value?.size) return ['Free Size']
  return product.value.size.split(/[/,]+/).map(s => s.trim()).filter(Boolean)
})

// ตาราง Size Chart อัตโนมัติตามประเภทสินค้าและหน่วยวัด (นิ้ว / ซม.)
const sizeChartData = computed(() => {
  if (!product.value) return { headers: [], rows: [], note: '' }
  const name = product.value.name || ''
  const isInch = sizeUnit.value === 'inch'

  if (name.includes('กางเกง') || name.includes('ยีนส์')) {
    return {
      headers: ['ขนาด (Size)', isInch ? 'รอบเอว (นิ้ว)' : 'รอบเอว (ซม.)', isInch ? 'รอบสะโพก (นิ้ว)' : 'รอบสะโพก (ซม.)', isInch ? 'รอบต้นขา (นิ้ว)' : 'รอบต้นขา (ซม.)', isInch ? 'ความยาว (นิ้ว)' : 'ความยาว (ซม.)'],
      rows: isInch ? [
        ['S', '25 - 26"', '35 - 36"', '21"', '39"'],
        ['M', '27 - 28"', '37 - 38"', '22"', '39.5"'],
        ['L', '29 - 30"', '39 - 40"', '23"', '40"'],
        ['XL', '31 - 32"', '41 - 42"', '24"', '40.5"'],
        ['2XL', '33 - 34"', '43 - 44"', '25"', '41"']
      ] : [
        ['S', '64 - 66 cm', '89 - 91 cm', '53 cm', '99 cm'],
        ['M', '68 - 71 cm', '94 - 96 cm', '56 cm', '100 cm'],
        ['L', '74 - 76 cm', '99 - 102 cm', '58 cm', '101.5 cm'],
        ['XL', '79 - 81 cm', '104 - 107 cm', '61 cm', '103 cm'],
        ['2XL', '84 - 86 cm', '109 - 112 cm', '63.5 cm', '104 cm']
      ],
      note: 'วัดจากสินค้าจริง อาจมีความคลาดเคลื่อน 0.5 - 1 นิ้ว (แนะนำเผื่อ 1 ไซส์หากชอบทรงหลวมมาก)'
    }
  }

  if (name.includes('รองเท้า')) {
    return {
      headers: ['ไซส์ (EU)', 'ความยาวเท้า (ซม.)', 'ความยาวเท้า (นิ้ว)', 'คำแนะนำการเลือกไซส์'],
      rows: [
        ['38', '24.0 cm', '9.45"', 'เท้าเรียวปกติใส่ตรงไซส์'],
        ['39', '24.5 cm', '9.65"', 'เท้าเรียวปกติใส่ตรงไซส์'],
        ['40', '25.0 cm', '9.84"', 'หน้าเท้ากว้างแนะนำ +1 ไซส์'],
        ['41', '25.5 cm', '10.04"', 'หน้าเท้ากว้างแนะนำ +1 ไซส์'],
        ['42', '26.0 cm', '10.24"', 'หน้าเท้ากว้างแนะนำ +1 ไซส์'],
        ['43', '26.5 cm', '10.43"', 'หน้าเท้ากว้างแนะนำ +1 ไซส์']
      ],
      note: 'วิธีวัด: วางเท้าบนกระดาษแล้ววัดจากปลายนิ้วโป้งถึงส้นเท้าส่วนที่ยาวที่สุด'
    }
  }

  if (name.includes('กระเป๋า') || name.includes('หมวก') || name.includes('แว่น')) {
    return {
      headers: ['ขนาด', 'รายละเอียดสัดส่วน', 'ความจุ / การปรับระดับ'],
      rows: [
        ['Free Size', isInch ? 'กว้าง 11" × สูง 8" × หนา 4"' : 'กว้าง 28 cm × สูง 20 cm × หนา 10 cm', 'ปรับสายได้ตามสรีระ ใช้งานได้ทุกเพศ']
      ],
      note: 'ขนาดมาตรฐานสำหรับใช้งานประจำวัน'
    }
  }

  return {
    headers: ['ขนาด (Size)', isInch ? 'รอบอก (นิ้ว)' : 'รอบอก (ซม.)', isInch ? 'ไหล่กว้าง (นิ้ว)' : 'ไหล่กว้าง (ซม.)', isInch ? 'แขนยาว (นิ้ว)' : 'แขนยาว (ซม.)', isInch ? 'ความยาวเสื้อ (นิ้ว)' : 'ความยาวเสื้อ (ซม.)'],
    rows: isInch ? [
      ['S', '36 - 38"', '16"', '22"', '25"'],
      ['M', '38 - 40"', '17"', '22.5"', '26"'],
      ['L', '40 - 42"', '18"', '23"', '27"'],
      ['XL', '42 - 44"', '19"', '23.5"', '28"']
    ] : [
      ['S', '91 - 96 cm', '40.5 cm', '56 cm', '63.5 cm'],
      ['M', '96 - 102 cm', '43 cm', '57 cm', '66 cm'],
      ['L', '102 - 107 cm', '45.5 cm', '58.5 cm', '68.5 cm'],
      ['XL', '107 - 112 cm', '48 cm', '59.5 cm', '71 cm']
    ],
    note: 'ขนาดวัดจากหน้าผ้าจริง อาจคลาดเคลื่อนเล็กน้อย 0.5 - 1 นิ้ว'
  }
})

const scrollToSizeChart = () => {
  if (sizeChartRef.value) {
    sizeChartRef.value.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

// แกลเลอรีรูปภาพดีเทล 5 มุมมอง (เปลี่ยนตามสีที่เลือก)
const galleryImages = computed(() => {
  if (!product.value) return []
  const currentVariant = colorVariants.value.find(c => c.name === selectedColor.value) || colorVariants.value[0]
  const baseImg = currentVariant ? currentVariant.image : (product.value.image_url || 'https://via.placeholder.com/600')

  return [
    { url: baseImg, label: 'ภาพรวมสินค้า' },
    { url: baseImg, label: 'ดีเทลด้านหน้า', style: 'object-position: top center; transform: scale(1.15);' },
    { url: baseImg, label: 'ดีเทลเนื้อผ้า & ลายปัก', style: 'object-position: center left; transform: scale(1.35);' },
    { url: baseImg, label: 'ดีเทลปลายขา & ทรง', style: 'object-position: bottom center; transform: scale(1.2);' },
    { url: baseImg, label: 'มุมมองเต็มตัว', style: 'object-position: center;' }
  ]
})

const currentImageObj = computed(() => {
  return galleryImages.value[activeImageIndex.value] || { url: '', label: '', style: '' }
})

const selectColorVariant = (variant) => {
  selectedColor.value = variant.name
  activeImageIndex.value = 0
}

const prevImage = () => {
  if (galleryImages.value.length === 0) return
  activeImageIndex.value = (activeImageIndex.value - 1 + galleryImages.value.length) % galleryImages.value.length
}

const nextImage = () => {
  if (galleryImages.value.length === 0) return
  activeImageIndex.value = (activeImageIndex.value + 1) % galleryImages.value.length
}

const loadProduct = async (id) => {
  const res = await axios.get('http://localhost:5000/api/products')
  const all = res.data
  const found = all.find(p => String(p.id) === String(id))
  if (found) {
    product.value = found
    selectedColor.value = colorVariants.value[0]?.name || ''
    selectedSize.value = sizeOptions.value[0] || ''
    activeImageIndex.value = 0
    quantity.value = 1
    relatedProducts.value = all.filter(p => p.id !== found.id).slice(0, 4)
  }
}

onMounted(() => loadProduct(route.params.id))

const changeQty = (delta) => {
  if (!product.value) return
  const next = quantity.value + delta
  if (next >= 1 && next <= product.value.stock) {
    quantity.value = next
  }
}

const toggleFav = () => {
  isFavorite.value = !isFavorite.value
  favCount.value += isFavorite.value ? 1 : -1
}

const handleAddToCart = (buyNow = false) => {
  if (!product.value) return
  const currentVariant = colorVariants.value.find(c => c.name === selectedColor.value)
  const itemToAdd = {
    ...product.value,
    color: selectedColor.value || product.value.color,
    size: selectedSize.value || product.value.size,
    image_url: currentVariant ? currentVariant.image : product.value.image_url
  }
  auth.addToCart(itemToAdd, quantity.value)
  if (buyNow) {
    router.push('/cart')
  } else {
    alert(`เพิ่ม "${product.value.name}" (สี: ${selectedColor.value} / ขนาด: ${selectedSize.value}) จำนวน ${quantity.value} ชิ้น ลงตะกร้าแล้ว!`)
  }
}
</script>

<template>
  <div v-if="product" class="pb-5">
    <!-- Breadcrumb -->
    <nav aria-label="breadcrumb" class="mb-3">
      <ol class="breadcrumb small bg-white px-3 py-2 rounded shadow-sm">
        <li class="breadcrumb-item"><router-link to="/" class="text-decoration-none text-dark">หน้าแรก</router-link></li>
        <li class="breadcrumb-item text-muted">{{ product.category_name || 'เสื้อผ้าแฟชั่น' }}</li>
        <li class="breadcrumb-item active text-truncate" style="max-width: 380px;">{{ product.name }}</li>
      </ol>
    </nav>

    <!-- กล่องรายละเอียดสินค้าหลัก -->
    <div class="card border-0 shadow-sm p-4 mb-4">
      <div class="row g-4">
        <!-- ฝั่งซ้าย: แกลเลอรีรูปย่อยแนวตั้ง + รูปใหญ่ -->
        <div class="col-lg-6">
          <div class="d-flex gap-3">
            <div class="d-flex flex-column gap-2" style="width: 72px;">
              <div
                v-for="(imgObj, idx) in galleryImages"
                :key="idx"
                @mouseover="activeImageIndex = idx"
                @click="activeImageIndex = idx"
                :class="['border rounded overflow-hidden bg-light position-relative', activeImageIndex === idx ? 'border-dark border-2 shadow-sm' : 'opacity-75']"
                style="width: 72px; height: 88px; cursor: pointer;"
                :title="imgObj.label"
              >
                <img :src="imgObj.url" class="w-100 h-100" :style="`object-fit: cover; ${imgObj.style || ''}`">
              </div>
            </div>

            <div class="flex-grow-1 position-relative border rounded bg-light overflow-hidden d-flex align-items-center justify-content-center" style="height: 480px;">
              <img
                :src="currentImageObj.url"
                class="w-100 h-100"
                :style="`object-fit: cover; transition: transform 0.3s ease; ${currentImageObj.style || ''}`"
              >

              <span class="position-absolute top-0 end-0 m-3 badge bg-dark bg-opacity-75 px-3 py-2 rounded-pill">
                {{ currentImageObj.label }} ({{ activeImageIndex + 1 }}/{{ galleryImages.length }})
              </span>

              <button
                type="button"
                @click="prevImage"
                class="btn btn-light rounded-circle shadow position-absolute top-50 start-0 translate-middle-y ms-2 d-flex align-items-center justify-content-center"
                style="width: 38px; height: 38px;"
              >
                <i class="bi bi-chevron-left fw-bold"></i>
              </button>

              <button
                type="button"
                @click="nextImage"
                class="btn btn-light rounded-circle shadow position-absolute top-50 end-0 translate-middle-y me-2 d-flex align-items-center justify-content-center"
                style="width: 38px; height: 38px;"
              >
                <i class="bi bi-chevron-right fw-bold"></i>
              </button>
            </div>
          </div>

          <div class="d-flex justify-content-between align-items-center mt-3 pt-2 border-top small">
            <div class="d-flex align-items-center gap-2">
              <span class="text-muted">แชร์สินค้า:</span>
              <i class="bi bi-facebook text-primary fs-5" style="cursor: pointer;"></i>
              <i class="bi bi-line text-success fs-5" style="cursor: pointer;"></i>
              <i class="bi bi-link-45deg text-secondary fs-4" style="cursor: pointer;"></i>
            </div>
            <button @click="toggleFav" class="btn btn-link text-decoration-none text-dark p-0">
              <i :class="['bi fs-5 me-1', isFavorite ? 'bi-heart-fill text-danger' : 'bi-heart text-danger']"></i>
              ถูกใจ ({{ favCount }} รีวิว)
            </button>
          </div>
        </div>

        <!-- ฝั่งขวา: ข้อมูลสินค้า, เลือกสี, เลือกขนาด -->
        <div class="col-lg-6">
          <div class="mb-1">
            <span class="badge bg-info text-dark me-2">NEW ARRIVAL</span>
            <span class="fw-bold fs-5">{{ product.name }}</span>
          </div>

          <div class="d-flex align-items-center gap-3 small text-muted mb-3">
            <span>SKU: <code>PW{{ String(product.id).padStart(6, '0') }}</code></span>
            <span>|</span>
            <span class="text-warning fw-bold">
              <i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i>
              <span class="text-muted ms-1">({{ favCount }} รีวิว)</span>
            </span>
          </div>

          <div class="mb-3">
            <div class="d-flex align-items-baseline gap-2">
              <span class="fs-2 fw-bold text-dark">฿{{ Number(product.price).toLocaleString() }}</span>
              <span class="text-muted text-decoration-line-through small">฿{{ Math.round(Number(product.price) * 1.25).toLocaleString() }}</span>
              <span class="badge bg-danger">-20%</span>
            </div>
          </div>

          <div class="border border-info rounded p-2 px-3 mb-4 small d-flex align-items-center gap-2" style="background-color: #f4fbfd;">
            <i class="bi bi-truck text-info fs-5"></i>
            <div>
              <strong class="text-dark">Free Shipping</strong> • จัดส่งฟรีเมื่อสั่งซื้อครบ 5 ชิ้นขึ้นไป (รับส่วนลดราคาส่งเพิ่ม 10% - 20%)
            </div>
          </div>

          <!-- ตัวเลือก สี -->
          <div class="mb-4">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <div class="small">
                <span class="fw-bold text-dark">สี:</span>
                <span class="ms-2 text-secondary">{{ selectedColor }}</span>
              </div>
              <span class="small text-muted">คลิกที่รูปเพื่อเปลี่ยนสี</span>
            </div>

            <div class="d-flex flex-wrap gap-2">
              <div
                v-for="variant in colorVariants"
                :key="variant.name"
                @click="selectColorVariant(variant)"
                :class="['border rounded p-1 text-center', selectedColor === variant.name ? 'border-dark border-2 shadow-sm' : 'border-secondary-subtle']"
                style="width: 68px; cursor: pointer;"
              >
                <img :src="variant.image" class="w-100 rounded-1" style="height: 68px; object-fit: cover;">
                <div class="text-truncate mt-1" style="font-size: 0.72rem;">{{ variant.name }}</div>
              </div>
            </div>
          </div>

          <!-- ตัวเลือก ขนาด -->
          <div class="mb-4">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <div class="small">
                <span class="fw-bold text-dark">ขนาด:</span>
                <span class="ms-2 text-secondary">{{ selectedSize }}</span>
              </div>
              <button
                type="button"
                @click="scrollToSizeChart"
                class="btn btn-link btn-sm text-primary text-decoration-none p-0 fw-bold"
              >
                <i class="bi bi-rulers me-1"></i>ดูตารางขนาด (Size Chart)
              </button>
            </div>

            <div class="d-flex flex-wrap gap-2">
              <button
                v-for="sz in sizeOptions"
                :key="sz"
                type="button"
                @click="selectedSize = sz"
                :class="['btn btn-sm rounded-pill px-3 py-2', selectedSize === sz ? 'btn-dark fw-bold' : 'btn-outline-secondary text-dark']"
              >
                {{ sz }}
              </button>
            </div>
          </div>

          <!-- ตัวเลือก จำนวน -->
          <div class="d-flex align-items-center gap-3 mb-4">
            <span class="small fw-bold text-dark">จำนวน:</span>
            <div class="input-group input-group-sm" style="width: 130px;">
              <button @click="changeQty(-1)" :disabled="quantity <= 1" class="btn btn-outline-secondary rounded-start-pill" type="button">-</button>
              <input v-model.number="quantity" type="number" min="1" :max="product.stock" class="form-control text-center">
              <button @click="changeQty(1)" :disabled="quantity >= product.stock" class="btn btn-outline-secondary rounded-end-pill" type="button">+</button>
            </div>
            <span class="small text-muted">คงเหลือ {{ product.stock }} ชิ้น</span>
          </div>

          <!-- ปุ่มสั่งซื้อ -->
          <div class="d-flex gap-3">
            <button
              @click="handleAddToCart(false)"
              :disabled="product.stock <= 0"
              class="btn btn-dark btn-lg flex-fill fw-bold fs-6 rounded-1 py-3"
            >
              <i class="bi bi-bag-plus me-2"></i>เพิ่มลงตะกร้า
            </button>
            <button
              @click="handleAddToCart(true)"
              :disabled="product.stock <= 0"
              class="btn btn-danger btn-lg px-4 fw-bold fs-6 rounded-1 py-3"
            >
              ซื้อเลย
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ตารางขนาดสินค้า (Size Chart) -->
    <div ref="sizeChartRef" class="card border-0 shadow-sm p-4 mb-4">
      <div class="d-flex flex-wrap justify-content-between align-items-center border-bottom pb-2 mb-3 gap-2">
        <h6 class="fw-bold mb-0"><i class="bi bi-rulers text-primary me-2"></i>ตารางขนาดสินค้า (Size Chart)</h6>
        <div class="btn-group btn-group-sm" role="group">
          <button
            type="button"
            @click="sizeUnit = 'inch'"
            :class="['btn', sizeUnit === 'inch' ? 'btn-dark' : 'btn-outline-secondary']"
          >
            หน่วย: นิ้ว (Inch)
          </button>
          <button
            type="button"
            @click="sizeUnit = 'cm'"
            :class="['btn', sizeUnit === 'cm' ? 'btn-dark' : 'btn-outline-secondary']"
          >
            หน่วย: เซนติเมตร (CM)
          </button>
        </div>
      </div>

      <div class="table-responsive">
        <table class="table table-bordered table-hover text-center align-middle mb-2 small">
          <thead class="table-light">
            <tr>
              <th v-for="(h, i) in sizeChartData.headers" :key="i" class="py-2">{{ h }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, rIdx) in sizeChartData.rows"
              :key="rIdx"
              :class="{ 'table-warning fw-bold': selectedSize.toUpperCase().startsWith(row[0]) }"
            >
              <td v-for="(cell, cIdx) in row" :key="cIdx" class="py-2">
                <span v-if="cIdx === 0" class="badge bg-dark px-2 py-1">{{ cell }}</span>
                <span v-else>{{ cell }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="small text-muted">
        <i class="bi bi-info-circle me-1"></i>{{ sizeChartData.note }}
      </div>
    </div>

    <!-- ดีเทลและรายละเอียดสินค้า -->
    <div class="card border-0 shadow-sm p-4 mb-4">
      <h6 class="fw-bold border-bottom pb-2 mb-3">ดีเทลและรายละเอียดสินค้า (Product Details)</h6>
      <div class="row g-3 small mb-4">
        <div class="col-md-6">
          <div class="d-flex border-bottom py-2">
            <span class="text-muted w-50">สไตล์:</span>
            <span class="fw-bold">สตรีทแวร์ / แฟชั่นเกาหลี (Streetwear & Casual)</span>
          </div>
          <div class="d-flex border-bottom py-2">
            <span class="text-muted w-50">สีที่มีจำหน่าย:</span>
            <span class="fw-bold">{{ product.color }}</span>
          </div>
          <div class="d-flex border-bottom py-2">
            <span class="text-muted w-50">ดีเทลตกแต่ง:</span>
            <span class="fw-bold">งานปักลายประณีต, แต่งโบว์/กระเป๋าข้างใช้งานได้จริง</span>
          </div>
        </div>
        <div class="col-md-6">
          <div class="d-flex border-bottom py-2">
            <span class="text-muted w-50">ทรง / ฟิตติ้ง:</span>
            <span class="fw-bold">ทรงหลวมใส่สบาย (Loose / Wide Leg Fit)</span>
          </div>
          <div class="d-flex border-bottom py-2">
            <span class="text-muted w-50">ขนาดที่มีจำหน่าย:</span>
            <span class="fw-bold">{{ product.size }}</span>
          </div>
          <div class="d-flex border-bottom py-2">
            <span class="text-muted w-50">เนื้อผ้า:</span>
            <span class="fw-bold">ผ้านิ่มระบายอากาศดี ไม่ระคายเคืองผิว</span>
          </div>
        </div>
      </div>

      <div class="bg-light p-3 rounded small" style="white-space: pre-line; line-height: 1.8;">
        <strong>คำอธิบายเพิ่มเติม:</strong><br>{{ product.description }}
      </div>
    </div>

    <!-- สินค้าแนะนำ -->
    <div v-if="relatedProducts.length > 0">
      <h6 class="fw-bold mb-3">สินค้าสไตล์ใกล้เคียงที่คุณอาจชอบ</h6>
      <div class="row g-3">
        <div v-for="rel in relatedProducts" :key="rel.id" class="col-6 col-md-3">
          <div @click="loadProduct(rel.id); router.push(`/product/${rel.id}`)" class="card h-100 border-0 shadow-sm" style="cursor: pointer;">
            <img :src="rel.image_url || 'https://via.placeholder.com/300'" class="card-img-top" style="height: 200px; object-fit: cover;">
            <div class="card-body p-2">
              <div class="small fw-bold text-truncate">{{ rel.name }}</div>
              <div class="text-danger fw-bold">฿{{ Number(rel.price).toLocaleString() }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>