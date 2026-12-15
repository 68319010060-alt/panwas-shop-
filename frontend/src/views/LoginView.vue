<script setup>
import { ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'
import { useI18n } from '../i18n'

const username = ref('')
const password = ref('123456')
const errorMsg = ref('')
const auth = useAuthStore()
const router = useRouter()
const { t } = useI18n()

const submitLogin = async () => {
  try {
    await auth.login(username.value, password.value)
    router.push(auth.isBackoffice ? '/admin' : '/')
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'Login failed'
  }
}

const quickFill = (roleUser) => {
  username.value = roleUser
  password.value = '123456'
}
</script>

<template>
  <div class="row justify-content-center mt-5">
    <div class="col-md-5">
      <div class="card shadow border-0 p-4">
        <h3 class="text-center fw-bold mb-3">{{ t.loginTitle }}</h3>
        <div v-if="errorMsg" class="alert alert-danger py-2">{{ errorMsg }}</div>
        <form @submit.prevent="submitLogin">
          <div class="mb-3">
            <label class="form-label">{{ t.username }}</label>
            <input v-model="username" type="text" class="form-control" required>
          </div>
          <div class="mb-3">
            <label class="form-label">{{ t.password }}</label>
            <input v-model="password" type="password" class="form-control" required>
          </div>
          <button type="submit" class="btn btn-dark w-100">{{ t.login }}</button>
        </form>

        <div class="text-center mt-3">
          <router-link to="/register" class="btn btn-outline-primary btn-sm w-100">
            <i class="bi bi-person-plus me-1"></i>สมัครสมาชิกใหม่ (สำหรับลูกค้า)
          </router-link>
        </div>

        <hr class="my-4">
        <p class="small text-muted text-center mb-2">ทดสอบสิทธิ์ทั้ง 4 ระดับ (รหัสผ่าน: 123456)</p>
        <div class="d-flex flex-wrap gap-2 justify-content-center">
          <button @click="quickFill('superadmin')" class="btn btn-outline-danger btn-sm">SuperAdmin</button>
          <button @click="quickFill('admin')" class="btn btn-outline-warning btn-sm">Admin</button>
          <button @click="quickFill('staff')" class="btn btn-outline-info btn-sm">staff</button>
          <button @click="quickFill('customer')" class="btn btn-outline-secondary btn-sm">customer</button>
        </div>
      </div>
    </div>
  </div>
</template>