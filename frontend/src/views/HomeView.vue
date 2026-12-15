<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'
import { useI18n } from '../i18n'

const products = ref([])
const coupons = ref([])
const quantities = ref({})
const auth = useAuthStore()
const router = useRouter()
const { t } = useI18n()

onMounted(async () => {
  const [resProd, resCoup] = await Promise.all([
    axios.get('http://localhost:5000/api/products'),
    axios.get('http://localhost:5000/api/coupons')
  ])
  products.value = resProd.data
  coupons.value = resCoup.data
  products.value.forEach(p => quantities.value[p.id] = 1)
})

const handleAdd = (item) => {
  const qty = quantities.value[item.id] || 1
  auth.addToCart(item, qty)
  alert(`${t.value.addToCart}: "${item.name}" (${qty} ${t.value.pieces})`)
}

const quickBulkOrder = (item, qty) => {
  auth.addToCart(item, qty)
  router.push('/cart')
}

const handleUploadColor2 = (e, obj) => {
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
      obj.image_url_2 = canvas.toDataURL('image/jpeg', 0.85);
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
};

</script>

<template>
  <div class="p-4 mb-4 bg-dark text-white rounded-3 shadow-sm">
    <div class="row align-items-center">
      <div class="col-md-7">
        <span class="badge bg-warning text-dark mb-2">WHOLESALE & PROMOTION</span>
        <h2 class="fw-bold">{{ t.heroTitle }}</h2>
        <p class="mb-2 text-light">
          <i class="bi bi-check-circle-fill text-success me-1"></i> {{ t.heroDesc1 }}<br>
          <i class="bi bi-check-circle-fill text-success me-1"></i> {{ t.heroDesc2 }}
        </p>
      </div>
      <div class="col-md-5">
        <div class="bg-white text-dark p-3 rounded-3">
          <h6 class="fw-bold mb-2"><i class="bi bi-ticket-perforated-fill text-danger me-1"></i>{{ t.availableCoupons }}</h6>
          <div class="d-flex flex-wrap gap-2">
            <span v-for="c in coupons" :key="c.id" class="badge bg-light text-dark border border-danger p-2">
              <strong class="text-danger">{{ c.code }}</strong> : 
              -{{ c.discount_type === 'percent' ? `${c.discount_value}%` : `฿${c.discount_value}` }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="row g-4">
    <div v-for="item in products" :key="item.id" class="col-md-6 col-lg-3">
      <div class="card h-100 shadow-sm border-0">
        <router-link :to="`/product/${item.id}`"><img :src="item.image_url || 'https://via.placeholder.com/300'" class="card-img-top" style="height: 220px; object-fit: cover; cursor: pointer;"></router-link>
        <div class="card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="badge bg-secondary">{{ item.category_name }}</span>
            <span class="small text-muted">{{ t.stock }}: {{ item.stock }} {{ t.pieces }}</span>
          </div>
          <router-link :to="`/product/${item.id}`" class="text-decoration-none text-dark"><h5 class="card-title fs-6 fw-bold">{{ item.name }}</h5></router-link>
          <p class="card-text text-muted small flex-grow-1">{{ item.description }}</p>
          <div class="small text-muted mb-2">{{ t.size }}: {{ item.size }} | {{ t.color }}: {{ item.color }}</div>
          
          <div class="fw-bold text-primary fs-5 mb-2">฿{{ Number(item.price).toLocaleString() }}</div>

          <div class="input-group input-group-sm mb-2">
            <span class="input-group-text">{{ t.qty }}</span>
            <input type="number" v-model.number="quantities[item.id]" min="1" :max="item.stock" class="form-control text-center">
            <button @click="handleAdd(item)" :disabled="item.stock <= 0" class="btn btn-dark">
              <i class="bi bi-cart-plus"></i> {{ t.addToCart }}
            </button>
          </div>

          <div class="d-flex gap-1">
            <button @click="quickBulkOrder(item, 5)" :disabled="item.stock < 5" class="btn btn-outline-success btn-sm flex-fill" style="font-size: 0.75rem;">
              {{ t.order5 }}
            </button>
            <button @click="quickBulkOrder(item, 10)" :disabled="item.stock < 10" class="btn btn-outline-danger btn-sm flex-fill" style="font-size: 0.75rem;">
              {{ t.order10 }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>