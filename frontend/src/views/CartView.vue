<script setup>
import { ref, computed } from 'vue'
import axios from 'axios'
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'

const auth = useAuthStore()
const router = useRouter()

const couponCode = ref('')
const appliedCoupon = ref(null)
const shippingAddress = ref('')
const customerPhone = ref('')
const orderNote = ref('')
const paymentMethod = ref('transfer') // 'transfer' | 'cod'
const paymentSlip = ref('')
const loadingGps = ref(false)
const submitting = ref(false)

// ตั้งค่าบัญชีร้านค้า (สามารถแก้ไขเบอร์พร้อมเพย์/เลขบัญชีตรงนี้ได้)
const shopBank = {
  bankName: 'ธนาคารกสิกรไทย (KBANK)',
  accountNo: '123-4-56789-0',
  accountName: 'บจก. พันวาส ช็อป (Panwas Shop)',
  promptpayId: '0812345678'
}

const totalItems = computed(() => auth.cart.reduce((sum, i) => sum + i.quantity, 0))
const subtotal = computed(() => auth.cart.reduce((sum, i) => sum + (Number(i.price) * i.quantity), 0))

const bulkDiscountRate = computed(() => {
  if (totalItems.value >= 10) return 0.20
  if (totalItems.value >= 5) return 0.10
  return 0
})

const bulkDiscount = computed(() => Math.round(subtotal.value * bulkDiscountRate.value))

const couponDiscount = computed(() => {
  if (!appliedCoupon.value) return 0
  const afterBulk = subtotal.value - bulkDiscount.value
  if (appliedCoupon.value.discount_type === 'percent') {
    return Math.round(afterBulk * (Number(appliedCoupon.value.discount_value) / 100))
  }
  return Math.min(afterBulk, Number(appliedCoupon.value.discount_value))
})

const totalAmount = computed(() => Math.max(0, subtotal.value - bulkDiscount.value - couponDiscount.value))

// สร้างลิงก์รูป QR PromptPay ตามยอดเงินจริงอัตโนมัติ
const promptpayQrUrl = computed(() => {
  return `https://promptpay.io/${shopBank.promptpayId}/${totalAmount.value}.png`
})

const copyAccountNo = () => {
  navigator.clipboard.writeText(shopBank.accountNo.replace(/-/g, ''))
  alert(`คัดลอกเลขบัญชี ${shopBank.accountNo} เรียบร้อยแล้ว!`)
}

const getAddressFromGPS = () => {
  if (!navigator.geolocation) {
    alert('เบราว์เซอร์ของคุณไม่รองรับการดึงตำแหน่ง GPS')
    return
  }

  loadingGps.value = true
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords
      try {
        const res = await axios.get(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&accept-language=th`
        )
        const addr = res.data.address || {}
        const parts = [
          addr.house_number,
          addr.road,
          addr.suburb || addr.quarter || addr.village,
          addr.city_district || addr.district || addr.county,
          addr.province || addr.state,
          addr.postcode
        ].filter(Boolean)

        const fullAddr = parts.length > 0 ? parts.join(' ') : res.data.display_name
        shippingAddress.value = fullAddr

        const mapLink = `https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`
        if (!orderNote.value.includes('maps.google.com')) {
          orderNote.value = orderNote.value
            ? `${orderNote.value} | พิกัดส่งของ: ${mapLink}`
            : `พิกัดส่งของ: ${mapLink}`
        }
      } catch (err) {
        shippingAddress.value = `พิกัดละติจูด ${latitude.toFixed(6)}, ลองจิจูด ${longitude.toFixed(6)}`
      } finally {
        loadingGps.value = false
      }
    },
    (error) => {
      loadingGps.value = false
      if (error.code === error.PERMISSION_DENIED) {
        alert('กรุณากด "อนุญาต (Allow)" การเข้าถึงตำแหน่งที่ตั้งในเบราว์เซอร์เพื่อดึงที่อยู่ GPS')
      } else {
        alert('ไม่สามารถดึงพิกัด GPS ได้ กรุณาลองใหม่อีกครั้ง')
      }
    },
    { enableHighAccuracy: true, timeout: 10000 }
  )
}

const applyCoupon = async () => {
  if (!couponCode.value.trim()) return
  try {
    const res = await axios.post('http://localhost:5000/api/coupons/validate', {
      code: couponCode.value.trim().toUpperCase(),
      subtotal: subtotal.value - bulkDiscount.value
    })
    appliedCoupon.value = res.data
    alert(`ใช้คูปอง ${res.data.code} สำเร็จ!`)
  } catch (err) {
    appliedCoupon.value = null
    alert(err.response?.data?.message || 'โค้ดส่วนลดไม่ถูกต้องหรือยอดไม่ถึงขั้นต่ำ')
  }
}

const handleSlipUpload = (event) => {
  const file = event.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = (e) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const MAX_WIDTH = 700
      const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      paymentSlip.value = canvas.toDataURL('image/jpeg', 0.8)
    }
    img.src = e.target.result
  }
  reader.readAsDataURL(file)
}

const checkout = async () => {
  if (!auth.token) {
    alert('กรุณาเข้าสู่ระบบก่อนทำการสั่งซื้อ')
    router.push('/login')
    return
  }
  if (!shippingAddress.value.trim()) {
    alert('กรุณากรอกที่อยู่จัดส่ง หรือกดปุ่มดึงที่อยู่จาก GPS')
    return
  }
  if (paymentMethod.value === 'cod' && !customerPhone.value.trim()) {
    alert('กรุณากรอกเบอร์โทรศัพท์สำหรับติดต่อรับสินค้าปลายทาง (COD)')
    return
  }

  const methodTag = paymentMethod.value === 'cod'
    ? '[เก็บเงินปลายทาง COD]'
    : '[โอนเงิน / QR PromptPay]'
  const finalNote = orderNote.value.trim() ? `${methodTag} ${orderNote.value.trim()}` : methodTag

  submitting.value = true
  try {
    await axios.post(
      'http://localhost:5000/api/orders',
      {
        items: auth.cart.map(i => ({
          product_id: i.id,
          product_name: i.name,
          size: i.size,
          color: i.color,
          price: i.price,
          quantity: i.quantity
        })),
        total_items: totalItems.value,
        subtotal: subtotal.value,
        bulk_discount: bulkDiscount.value,
        coupon_discount: couponDiscount.value,
        total_amount: totalAmount.value,
        shipping_address: shippingAddress.value,
        customer_phone: customerPhone.value,
        note: finalNote,
        payment_slip: paymentMethod.value === 'transfer' ? paymentSlip.value : ''
      },
      { headers: { Authorization: `Bearer ${auth.token}` } }
    )
    auth.clearCart()
    alert('สั่งซื้อสินค้าสำเร็จ! ขอบคุณที่ใช้บริการ Panwas Shop')
    router.push('/orders')
  } catch (err) {
    alert(err.response?.data?.message || 'เกิดข้อผิดพลาดในการสั่งซื้อ')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="pb-5">
    <h3 class="fw-bold mb-4"><i class="bi bi-cart3 me-2"></i>ตะกร้าสินค้า & ชำระเงิน</h3>

    <div v-if="auth.cart.length === 0" class="card border-0 shadow-sm p-5 text-center">
      <p class="text-muted fs-5 mb-3">ยังไม่มีสินค้าในตะกร้า</p>
      <div>
        <router-link to="/" class="btn btn-dark px-4">กลับไปเลือกซื้อสินค้า</router-link>
      </div>
    </div>

    <div v-else class="row g-4">
      <!-- ฝั่งซ้าย: รายการสินค้า & คูปอง -->
      <div class="col-lg-7">
        <div class="card border-0 shadow-sm p-3 mb-3">
          <div class="table-responsive">
            <table class="table align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>สินค้า</th>
                  <th>ราคา</th>
                  <th style="width: 110px;">จำนวน</th>
                  <th>รวม</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(item, idx) in auth.cart" :key="idx">
                  <td>
                    <div class="fw-bold">{{ item.name }}</div>
                    <small class="text-muted">สี: {{ item.color }} | ไซส์: {{ item.size }}</small>
                  </td>
                  <td>฿{{ Number(item.price).toLocaleString() }}</td>
                  <td>
                    <input
                      type="number"
                      v-model.number="item.quantity"
                      min="1"
                      :max="item.stock"
                      @change="auth.saveCart()"
                      class="form-control form-control-sm text-center"
                    >
                  </td>
                  <td class="fw-bold text-primary">฿{{ (Number(item.price) * item.quantity).toLocaleString() }}</td>
                  <td>
                    <button @click="auth.removeFromCart(idx)" class="btn btn-sm btn-outline-danger">
                      <i class="bi bi-trash"></i>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- โค้ดส่วนลด -->
        <div class="card border-0 shadow-sm p-3">
          <label class="form-label fw-bold small">ใช้โค้ดส่วนลด (Coupon)</label>
          <div class="input-group">
            <input v-model="couponCode" placeholder="กรอกรหัสคูปอง (เช่น SAVE50)" class="form-control text-uppercase">
            <button @click="applyCoupon" type="button" class="btn btn-dark">ใช้คูปอง</button>
          </div>
          <small v-if="appliedCoupon" class="text-success mt-1 d-block">
            <i class="bi bi-check-circle-fill me-1"></i>ใช้คูปอง {{ appliedCoupon.code }} ลดเพิ่ม ฿{{ couponDiscount.toLocaleString() }}
          </small>
        </div>
      </div>

      <!-- ฝั่งขวา: ที่อยู่ GPS + ช่องทางชำระเงิน + สรุปยอด -->
      <div class="col-lg-5">
        <div class="card border-0 shadow-sm p-4">
          <h5 class="fw-bold mb-3">1. ข้อมูลจัดส่งสินค้า</h5>

          <!-- ปุ่มดึงที่อยู่ตาม GPS -->
          <div class="mb-3">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <label class="form-label fw-bold small mb-0">ที่อยู่จัดส่ง*</label>
              <button
                type="button"
                @click="getAddressFromGPS"
                :disabled="loadingGps"
                class="btn btn-sm btn-outline-primary"
              >
                <span v-if="loadingGps" class="spinner-border spinner-border-sm me-1"></span>
                <i v-else class="bi bi-geo-alt-fill me-1"></i>
                {{ loadingGps ? 'กำลังค้นหาตำแหน่ง...' : 'ใช้ที่อยู่ปัจจุบัน (GPS)' }}
              </button>
            </div>
            <textarea
              v-model="shippingAddress"
              rows="2"
              placeholder="กดปุ่ม 'ใช้ที่อยู่ปัจจุบัน (GPS)' หรือพิมพ์ที่อยู่จัดส่ง..."
              class="form-control form-control-sm"
              required
            ></textarea>
          </div>

          <div class="row g-2 mb-3">
            <div class="col-md-6">
              <label class="form-label fw-bold small mb-1">เบอร์โทรศัพท์*</label>
              <input v-model="customerPhone" type="tel" placeholder="08X-XXX-XXXX" class="form-control form-control-sm">
            </div>
            <div class="col-md-6">
              <label class="form-label fw-bold small mb-1">หมายเหตุ / พิกัดแผนที่</label>
              <input v-model="orderNote" placeholder="จุดสังเกต / พิกัด GPS" class="form-control form-control-sm">
            </div>
          </div>

          <hr>

          <!-- 2. เลือกช่องทางการชำระเงิน -->
          <h5 class="fw-bold mb-3">2. เลือกช่องทางการชำระเงิน</h5>
          <div class="d-flex gap-2 mb-3">
            <button
              type="button"
              @click="paymentMethod = 'transfer'"
              :class="['btn btn-sm flex-fill py-2 fw-bold', paymentMethod === 'transfer' ? 'btn-primary' : 'btn-outline-secondary']"
            >
              <i class="bi bi-qr-code-scan me-1"></i>โอนเงิน / QR PromptPay
            </button>
            <button
              type="button"
              @click="paymentMethod = 'cod'"
              :class="['btn btn-sm flex-fill py-2 fw-bold', paymentMethod === 'cod' ? 'btn-success' : 'btn-outline-secondary']"
            >
              <i class="bi bi-cash-coin me-1"></i>เก็บเงินปลายทาง (COD)
            </button>
          </div>

          <!-- รายละเอียดกรณีเลือก โอนเงิน / QR PromptPay -->
          <div v-if="paymentMethod === 'transfer'" class="border rounded p-3 bg-light mb-3">
            <div class="row align-items-center g-2 mb-2">
              <div class="col-5 text-center">
                <img :src="promptpayQrUrl" alt="PromptPay QR" class="img-fluid rounded border bg-white p-1" style="max-height: 135px;">
                <div class="small text-muted mt-1" style="font-size: 0.7rem;">สแกน QR จ่ายได้ทุกธนาคาร</div>
              </div>
              <div class="col-7 small">
                <div class="fw-bold text-success mb-1">{{ shopBank.bankName }}</div>
                <div class="mb-1">
                  เลขบัญชี: <strong class="fs-6 text-dark">{{ shopBank.accountNo }}</strong>
                </div>
                <div class="text-muted mb-2">ชื่อบัญชี: {{ shopBank.accountName }}</div>
                <button type="button" @click="copyAccountNo" class="btn btn-sm btn-outline-dark w-100">
                  <i class="bi bi-clipboard me-1"></i>คัดลอกเลขบัญชี
                </button>
              </div>
            </div>

            <div class="mt-2 pt-2 border-top">
              <label class="form-label fw-bold small mb-1"><i class="bi bi-receipt me-1"></i>แนบสลิปโอนเงิน</label>
              <input type="file" accept="image/*" @change="handleSlipUpload" class="form-control form-control-sm">
              <img v-if="paymentSlip" :src="paymentSlip" class="mt-2 rounded border" style="max-height: 110px;">
            </div>
          </div>

          <!-- รายละเอียดกรณีเลือก เก็บเงินปลายทาง (COD) -->
          <div v-else class="alert alert-success small mb-3">
            <i class="bi bi-truck me-1"></i>
            <strong>ชำระเงินปลายทาง (COD):</strong> เตรียมชำระเงินสด <strong>฿{{ totalAmount.toLocaleString() }}</strong> กับพนักงานจัดส่งเมื่อได้รับสินค้า (กรุณากรอกเบอร์โทรศัพท์ที่ติดต่อได้)
          </div>

          <!-- สรุปยอดเงิน -->
          <div class="border-top pt-2">
            <div class="d-flex justify-content-between small mb-1">
              <span>จำนวนสินค้ารวม:</span>
              <span class="fw-bold">{{ totalItems }} ชิ้น</span>
            </div>
            <div class="d-flex justify-content-between small mb-1">
              <span>ยอดรวมสินค้า:</span>
              <span>฿{{ subtotal.toLocaleString() }}</span>
            </div>
            <div v-if="bulkDiscount > 0" class="d-flex justify-content-between small text-success mb-1">
              <span>ส่วนลดซื้อจำนวนมาก ({{ bulkDiscountRate * 100 }}%):</span>
              <span>-฿{{ bulkDiscount.toLocaleString() }}</span>
            </div>
            <div v-if="couponDiscount > 0" class="d-flex justify-content-between small text-danger mb-1">
              <span>ส่วนลดคูปอง:</span>
              <span>-฿{{ couponDiscount.toLocaleString() }}</span>
            </div>
            <div class="d-flex justify-content-between fs-5 fw-bold text-primary mt-2 pt-2 border-top">
              <span>ยอดชำระสุทธิ:</span>
              <span>฿{{ totalAmount.toLocaleString() }}</span>
            </div>
          </div>

          <button
            @click="checkout"
            :disabled="submitting"
            class="btn btn-danger w-100 mt-3 py-2 fw-bold"
          >
            {{ submitting ? 'กำลังบันทึกคำสั่งซื้อ...' : 'ยืนยันการสั่งซื้อ' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>