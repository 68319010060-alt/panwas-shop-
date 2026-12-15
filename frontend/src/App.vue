<script setup>
import { onMounted } from 'vue'
import { useAuthStore } from './stores/auth'
import { useRouter } from 'vue-router'
import { useI18n } from './i18n'

const auth = useAuthStore()
const router = useRouter()
const { currentLang, t, setLang, languages } = useI18n()

onMounted(() => {
  auth.fetchBulkSettings()
  if (auth.user?.full_name?.includes('เธ')) {
    auth.logout()
    router.push('/login')
  }
})

const handleLogout = () => {
  auth.logout()
  router.push('/login')
}
import { ref } from 'vue'
const isFooterExpanded = ref(false)
</script>

<template>
  <nav class="navbar navbar-expand-lg navbar-dark bg-dark sticky-top shadow-sm">
    <div class="container">
      <router-link class="navbar-brand fw-bold" to="/">
        <i class="bi bi-bag-heart-fill text-warning me-2"></i>PANWAS SHOP
      </router-link>
      <div class="d-flex align-items-center gap-2 flex-wrap">
        <router-link to="/" class="nav-link text-light px-2">{{ t.storefront }}</router-link>
        <router-link to="/cart" class="btn btn-primary btn-sm position-relative">
          <i class="bi bi-cart3 me-1"></i>{{ t.cartBulk }}
          <span v-if="auth.cartCount > 0" class="badge bg-warning text-dark ms-1 rounded-pill">{{ auth.cartCount }}</span>
        </router-link>
        <router-link v-if="auth.isBackoffice" to="/admin" class="btn btn-outline-warning btn-sm">
          <i class="bi bi-speedometer2 me-1"></i>{{ t.manageShop }} ({{ auth.user.role }})
        </router-link>

        <div class="d-flex align-items-center bg-secondary bg-opacity-25 rounded px-2 py-1">
          <i class="bi bi-globe2 text-warning me-1"></i>
          <select :value="currentLang" @change="e => setLang(e.target.value)" class="form-select form-select-sm bg-dark text-light border-0 py-0" style="width: auto;">
            <option v-for="lang in languages" :key="lang.code" :value="lang.code">{{ lang.label }}</option>
          </select>
        </div>

        <template v-if="auth.isAuthenticated">
          <router-link to="/profile" class="btn btn-sm btn-outline-light">
            <i class="bi bi-person-circle me-1"></i>{{ auth.user.full_name }}
          </router-link>
          <button @click="handleLogout" class="btn btn-sm btn-danger">{{ t.logout }}</button>
</template>
        <router-link v-else to="/login" class="btn btn-sm btn-light">{{ t.login }}</router-link>
      </div>
    </div>
  </nav>

  <main class="container py-4">
    <router-view />
  </main>
    <!-- Footer ช่องทางติดต่อร้านค้า (กดย่อ-ขยายได้) -->
    <footer id="panwas-contact-footer" class="bg-dark text-light mt-5 border-top border-secondary">
      <!-- แถบหัวข้อสำหรับกดย่อ/ขยาย -->
      <div
        @click="isFooterExpanded = !isFooterExpanded"
        class="container py-2 d-flex justify-content-between align-items-center"
        style="cursor: pointer; user-select: none;"
      >
        <div class="d-flex align-items-center gap-2 small">
          <span class="fw-bold text-warning"><i class="bi bi-bag-check-fill me-1"></i>PANWAS SHOP</span>
          <span class="text-secondary d-none d-sm-inline">| โทร: 081-234-5678 • LINE: @panwasshop</span>
        </div>
        <button type="button" class="btn btn-sm btn-outline-warning py-0 px-2" style="font-size: 0.78rem;">
          <i :class="['bi me-1', isFooterExpanded ? 'bi-chevron-down' : 'bi-chevron-up']"></i>
          {{ isFooterExpanded ? 'ย่อลง' : 'ดูข้อมูลติดต่อร้านค้า' }}
        </button>
      </div>

      <!-- เนื้อหารายละเอียด (แสดงเมื่อกดขยาย) -->
      <div v-show="isFooterExpanded" class="container pt-3 pb-3 border-top border-secondary">
        <div class="row g-4">
          <div class="col-md-4">
            <h6 class="fw-bold text-warning"><i class="bi bi-bag-check-fill me-2"></i>PANWAS SHOP</h6>
            <p class="small text-secondary mb-2">
              ศูนย์รวมสินค้าแฟชั่นและสินค้าขายส่งราคาโรงงาน จัดส่งรวดเร็วทั่วประเทศ พร้อมรับประกันคุณภาพสินค้าทุกชิ้น
            </p>
            <div class="small text-light">
              <i class="bi bi-clock me-1 text-warning"></i> เปิดให้บริการทุกวัน: 09:00 - 20:00 น.
            </div>
          </div>

          <div class="col-md-4">
            <h6 class="fw-bold mb-2">ช่องทางติดต่อสอบถาม / สั่งซื้อจำนวนมาก</h6>
            <ul class="list-unstyled small text-secondary mb-0">
              <li class="mb-1"><i class="bi bi-telephone-fill text-warning me-2"></i>โทร: 081-234-5678</li>
              <li class="mb-1"><i class="bi bi-envelope-fill text-warning me-2"></i>อีเมล: contact@panwasshop.com</li>
              <li class="mb-1"><i class="bi bi-geo-alt-fill text-warning me-2"></i>ที่ตั้งร้าน: อ.สว่างแดนดิน จ.สกลนคร 47110</li>
            </ul>
          </div>

          <div class="col-md-4">
            <h6 class="fw-bold mb-2">โซเชียลมีเดีย & แชทด่วน</h6>
            <div class="d-flex flex-wrap gap-2">
              <a href="https://line.me/ti/p/~@panwasshop" target="_blank" class="btn btn-sm btn-success">
                <i class="bi bi-line me-1"></i> LINE Official
              </a>
              <a href="https://facebook.com" target="_blank" class="btn btn-sm btn-primary">
                <i class="bi bi-facebook me-1"></i> Facebook Page
              </a>
              <a href="tel:0812345678" class="btn btn-sm btn-outline-light">
                <i class="bi bi-telephone me-1"></i> โทรหาร้าน
              </a>
            </div>
          </div>
        </div>
        <hr class="border-secondary my-3">
        <div class="text-center small text-secondary">
          &copy; 2026 Panwas Shop. All Rights Reserved.
        </div>
      </div>
    </footer>
</template>