import { defineStore } from 'pinia'
import axios from 'axios'

const API_URL = 'http://localhost:5000/api'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: JSON.parse(localStorage.getItem('user')) || null,
    token: localStorage.getItem('token') || null,
    cart: JSON.parse(localStorage.getItem('cart')) || [],
    bulkSettings: { tier1_qty: 5, tier1_discount: 10, tier2_qty: 10, tier2_discount: 20 }
  }),
  getters: {
    isAuthenticated: (state) => !!state.token,
    isBackoffice: (state) => ['SuperAdmin', 'Admin', 'staff'].includes(state.user?.role),
    cartCount: (state) => state.cart.reduce((sum, item) => sum + Number(item.qty), 0),
    cartSubtotal: (state) => state.cart.reduce((sum, item) => sum + (Number(item.price) * Number(item.qty)), 0),
    bulkDiscountRate() {
      if (this.cartCount >= Number(this.bulkSettings.tier2_qty)) return Number(this.bulkSettings.tier2_discount) / 100
      if (this.cartCount >= Number(this.bulkSettings.tier1_qty)) return Number(this.bulkSettings.tier1_discount) / 100
      return 0
    },
    bulkDiscountAmount() {
      return this.cartSubtotal * this.bulkDiscountRate
    }
  },
  actions: {
    async fetchBulkSettings() {
      try {
        const res = await axios.get(`${API_URL}/system/bulk-settings`)
        if (res.data) this.bulkSettings = res.data
      } catch (e) {}
    },
    saveCart() {
      localStorage.setItem('cart', JSON.stringify(this.cart))
    },
    async login(username, password) {
      const res = await axios.post(`${API_URL}/auth/login`, { username, password })
      this.token = res.data.token
      this.user = res.data.user
      localStorage.setItem('token', this.token)
      localStorage.setItem('user', JSON.stringify(this.user))
    },
    updateLocalUser(updatedFields) {
      this.user = { ...this.user, ...updatedFields }
      localStorage.setItem('user', JSON.stringify(this.user))
    },
    logout() {
      this.token = null
      this.user = null
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    },
    addToCart(product, qty = 1) {
      const amount = Math.max(1, Number(qty))
      const existing = this.cart.find(i => i.id === product.id)
      if (existing) {
        existing.qty = Math.min(product.stock, existing.qty + amount)
      } else {
        this.cart.push({ ...product, qty: Math.min(product.stock, amount) })
      }
      this.saveCart()
    },
    updateQty(productId, newQty) {
      const item = this.cart.find(i => i.id === productId)
      if (!item) return
      if (newQty <= 0) this.removeFromCart(productId)
      else {
        item.qty = Math.min(item.stock, Number(newQty))
        this.saveCart()
      }
    },
    removeFromCart(productId) {
      this.cart = this.cart.filter(i => i.id !== productId)
      this.saveCart()
    },
    clearCart() {
      this.cart = []
      this.saveCart()
    }
  }
})