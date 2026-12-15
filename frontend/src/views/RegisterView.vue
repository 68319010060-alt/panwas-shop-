<script setup>
import { ref } from 'vue'
import axios from 'axios'
import { useRouter } from 'vue-router'

const router = useRouter()
const form = ref({
  username: '',
  email: '',
  password: '',
  full_name: '',
  phone: '',
  default_address: '',
  tax_id: ''
})
const errorMsg = ref('')

const submitRegister = async () => {
  try {
    await axios.post('http://localhost:5000/api/auth/register', form.value)
    alert('สมัครสมาชิกสำเร็จ! กรุณาเข้าสู่ระบบ')
    router.push('/login')
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'สมัครสมาชิกไม่สำเร็จ'
  }
}
</script>

<template>
  <div class="row justify-content-center mt-4">
    <div class="col-md-6">
      <div class="card shadow border-0 p-4">
        <h3 class="text-center fw-bold mb-3">สมัครสมาชิกใหม่ (Customer)</h3>
        <div v-if="errorMsg" class="alert alert-danger py-2">{{ errorMsg }}</div>
        <form @submit.prevent="submitRegister" class="row g-3">
          <div class="col-md-6">
            <label class="form-label">ชื่อผู้ใช้งาน (Username)*</label>
            <input v-model="form.username" type="text" class="form-control" required>
          </div>
          <div class="col-md-6">
            <label class="form-label">รหัสผ่าน (Password)*</label>
            <input v-model="form.password" type="password" class="form-control" required>
          </div>
          <div class="col-md-6">
            <label class="form-label">ชื่อ-นามสกุล*</label>
            <input v-model="form.full_name" type="text" class="form-control" required>
          </div>
          <div class="col-md-6">
            <label class="form-label">อีเมล*</label>
            <input v-model="form.email" type="email" class="form-control" required>
          </div>
          <div class="col-md-6">
            <label class="form-label">เบอร์โทรศัพท์</label>
            <input v-model="form.phone" type="text" class="form-control">
          </div>
          <div class="col-md-6">
            <label class="form-label">เลขประจำตัวผู้เสียภาษี (สำหรับออกบิล)</label>
            <input v-model="form.tax_id" type="text" class="form-control" placeholder="ไม่บังคับ">
          </div>
          <div class="col-12">
            <label class="form-label">ที่อยู่จัดส่งเริ่มต้น</label>
            <textarea v-model="form.default_address" rows="2" class="form-control"></textarea>
          </div>
          <div class="col-12">
            <button type="submit" class="btn btn-dark w-100">ยืนยันการสมัครสมาชิก</button>
          </div>
        </form>
        <div class="text-center mt-3">
          <router-link to="/login" class="small">มีบัญชีอยู่แล้ว? เข้าสู่ระบบที่นี่</router-link>
        </div>
      </div>
    </div>
  </div>
</template>