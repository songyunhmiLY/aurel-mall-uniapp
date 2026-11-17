import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { OrderZone } from '@/types/order'

export interface CheckoutLine {
  productId: string
  quantity: number
}

interface Selection {
  zone: OrderZone
  items: CheckoutLine[]
  savedAt: number
}

/** 临时选择只在内存里，超过 2 小时视为过期，避免很久以后跳进结算页复用陈旧选择。 */
const EXPIRE_MS = 2 * 60 * 60 * 1000

/**
 * 创业专区的多选下单清单。
 * 创业商品不进购物车（购物车只装会员商城商品），所以选好后临时存在这里，结算页取一次就清空。
 */
export const useCheckoutStore = defineStore('checkout', () => {
  const selection = ref<Selection | null>(null)

  function setSelection(zone: OrderZone, items: CheckoutLine[]): void {
    selection.value = {
      zone,
      items: items.map((item) => ({ ...item })),
      savedAt: Date.now(),
    }
  }

  function takeSelection(zone: OrderZone): CheckoutLine[] {
    const current = selection.value
    selection.value = null
    if (!current || current.zone !== zone) return []
    if (Date.now() - current.savedAt > EXPIRE_MS) return []
    return current.items
  }

  return { selection, setSelection, takeSelection }
})
