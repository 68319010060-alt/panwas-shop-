<script setup>
import { ref } from 'vue'
import axios from 'axios'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const form = ref({
  full_name: auth.user?.full_name || '',
  phone: auth.user?.phone || '',
  default_address: auth.user?.default_address || '',
  tax_id: auth.user?.tax_id || ''
})

const saveProfile = async () => {
  await axios.put('http://localhost:5000/api/auth/profile', form.value, {
    headers: { Authorization: `Bearer ${auth.token}` }
  })
  auth.updateLocalUser(form.value)
  alert('อัปเดตข้อมูลโปรไฟล์และที่อยู่จัดส่งเรียบร้อย!')
}
</script>

<template>
  <div class="row justify-content-center">
    <div class="col-md-7">
      <div class="card shadow-sm border-0 p-4">
        <h4 class="fw-bold mb-3"><i class="bi bi-person-badge me-2"></i>โปรไฟล์และสมุดที่อยู่จัดส่ง</h4>
        <form @submit.prevent="saveProfile" class="row g-3">
          <div class="col-md-6">
            <label class="form-label">ชื่อผู้ใช้งาน</label>
            <input :value="auth.user?.username" class="form-control" disabled>
          </div>
          <div class="col-md-6">
            <label class="form-label">ระดับสิทธิ์</label>
            <input :value="auth.user?.role" class="form-control" disabled>
          </div>
          <div class="col-md-6">
            <label class="form-label">ชื่อ-นามสกุล</label>
            <input v-model="form.full_name" class="form-control" required>
          </div>
          <div class="col-md-6">
            <label class="form-label">เบอร์โทรศัพท์</label>
            <input v-model="form.phone" class="form-control">
          </div>
          <div class="col-12">
            <label class="form-label">เลขประจำตัวผู้เสียภาษี / ชื่อบริษัท (สำหรับออเดอร์จำนวนมาก)</label>
            <input v-model="form.tax_id" class="form-control" placeholder="ระบุหากต้องการใบกำกับภาษี">
          </div>
          <div class="col-12">
            <label class="form-label">ที่อยู่จัดส่งเริ่มต้น</label>
            <textarea v-model="form.default_address" rows="3" class="form-control"></textarea>
          </div>
          <div class="col-12">
            <button type="submit" class="btn btn-primary">บันทึกข้อมูล</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>