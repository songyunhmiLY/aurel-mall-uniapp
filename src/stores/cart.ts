import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { CartLine } from '@/types/cart'

/**
 * 购物车只存在本机，不请求后端。
 * 服务端没有购物车接口，跨端（小程序/H5）不会同步；下单时会用这里的内容重新组单。
 * 本地保存带时效：超过有效期（7 天）自动清空，避免长期囤积过期商品。
 */
const STORAGE_KEY = 'aurel.cart.v1'
/** 购物车本地保存有效期（毫秒）：7 天。 */
const EXPIRE_MS = 7 * 24 * 60 * 60 * 1000

function load(): CartLine[] {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    if (typeof raw !== 'object' || raw === null) return []
    const stored = raw as Record<string, unknown>
    const savedAt = typeof stored.savedAt === 'number' ? stored.savedAt : 0
    if (savedAt <= 0 || Date.now() - savedAt > EXPIRE_MS) return []
    if (!Array.isArray(stored.items)) return []
    return stored.items.flatMap((item) => (isCartLine(item) ? [item] : []))
  } catch {
    return []
  }
}

function isCartLine(value: unknown): value is CartLine {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return typeof record.id === 'string' && typeof record.name === 'string'
}

function linePrice(item: CartLine): number {
  if (typeof item.price === 'number') return item.price
  const parsed = Number(String(item.priceText).replace(/[^\d.]/g, ''))
  return Number.isFinite(parsed) ? parsed : 0
}

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartLine[]>(load())

  watch(
    items,
    (next) => {
      try {
        uni.setStorageSync(STORAGE_KEY, { savedAt: Date.now(), items: next })
      } catch {
        // 存储写满或被禁用时忽略，购物车退化成仅本次会话有效。
      }
    },
    { deep: true },
  )

  const count = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0))
  const selected = computed(() => items.value.filter((item) => item.checked !== false))
  const selectedAmount = computed(() =>
    selected.value.reduce((sum, item) => sum + linePrice(item) * item.quantity, 0),
  )
  const selectedPv = computed(() =>
    selected.value.reduce((sum, item) => sum + (item.pv || 0) * item.quantity, 0),
  )

  function replace(next: CartLine[]) {
    items.value = next.map((item) => ({
      ...item,
      quantity: item.quantity || 1,
      checked: item.checked !== false,
    }))
  }

  function add(
    product: { id: string; name: string; price: number; pv?: number; tone?: string },
    qty = 1,
  ) {
    const found = items.value.find((item) => item.id === product.id)
    if (found) {
      found.quantity += qty
      found.checked = true
      return
    }
    items.value.push({
      id: product.id,
      name: product.name,
      quantity: qty,
      price: product.price,
      pv: product.pv || 0,
      tone: product.tone,
      priceText: product.price.toFixed(2),
      checked: true,
    })
  }

  function changeQty(id: string, delta: number) {
    const found = items.value.find((item) => item.id === id)
    if (!found) return
    found.quantity = Math.max(1, found.quantity + delta)
  }

  function toggle(id: string) {
    const found = items.value.find((item) => item.id === id)
    if (!found) return
    found.checked = found.checked === false
  }

  function remove(id: string) {
    items.value = items.value.filter((item) => item.id !== id)
  }

  return {
    items,
    count,
    selected,
    selectedAmount,
    selectedPv,
    replace,
    add,
    changeQty,
    toggle,
    remove,
  }
})
