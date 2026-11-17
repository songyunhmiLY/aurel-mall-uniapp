<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { fenToYuan, fetchProducts } from '@/api/product'
import { sessionErrorMessage } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import QtyStepper from '@/components/common/QtyStepper.vue'
import ProductArt from '@/components/visual/ProductArt.vue'
import { money, yuan, yuanFen } from '@/demo/format'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { useCheckoutStore } from '@/stores/checkout'
import type { ProductView } from '@/types/product'

const checkout = useCheckoutStore()
const products = ref<ProductView[]>([])
/** 每件商品的购买数量，键是商品 id。没有键或为 0 表示未选。 */
const picked = ref<Record<string, number>>({})
const unitPrice = ref<number | null>(null)
const loaded = ref(false)
const errorText = ref('')

const lines = computed(() =>
  products.value
    .map((product) => ({ product, quantity: picked.value[product.id] ?? 0 }))
    .filter((line) => line.quantity > 0),
)
const count = computed(() => lines.value.reduce((sum, line) => sum + line.quantity, 0))
/** 应付按商品金额加运费估算，与结算页口径一致。 */
const totalFen = computed(() =>
  lines.value.reduce(
    (sum, line) => sum + (line.product.priceFen + line.product.freightFen) * line.quantity,
    0,
  ),
)

const notice = computed(() => {
  if (!loaded.value || errorText.value || !products.value.length) return ''
  const refund = '可勾选多件合并下单，付款成功后不可退单。'
  if (unitPrice.value == null) return refund
  return `区内所有产品单价均为 ${yuan(unitPrice.value)}，${refund}`
})

onShow(() => {
  void load()
})

async function load() {
  errorText.value = ''
  try {
    products.value = await fetchProducts('startup')
    const first = products.value[0]?.priceFen
    unitPrice.value =
      first != null && products.value.every((item) => item.priceFen === first)
        ? fenToYuan(first)
        : null
  } catch (error) {
    products.value = []
    unitPrice.value = null
    errorText.value = sessionErrorMessage(error, '商品加载失败')
  } finally {
    loaded.value = true
  }
}

function quantityOf(id: string): number {
  return picked.value[id] ?? 0
}

function changeQty(id: string, delta: number) {
  const next = Math.max(0, Math.min(9999, quantityOf(id) + delta))
  if (next === 0) {
    const rest = { ...picked.value }
    delete rest[id]
    picked.value = rest
    return
  }
  picked.value = { ...picked.value, [id]: next }
}

function openDetail(id: string) {
  openPage(withQuery(routes.productDetail, { id, zone: 'startup' }))
}

function goCheckout() {
  if (!lines.value.length) {
    uni.showToast({ title: '请先选择商品', icon: 'none' })
    return
  }
  checkout.setSelection(
    'startup',
    lines.value.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
  )
  openPage(withQuery(routes.checkout, { zone: 'startup', source: 'selection' }))
}
</script>

<template>
  <AppFrame title="创业专区">
    <view v-if="notice" class="pad">
      <view class="notice notice-ink">{{ notice }}</view>
    </view>
    <view v-if="errorText" class="empty">
      <view class="empty__title">暂时无法加载</view>
      <view class="empty__text">{{ errorText }}</view>
    </view>
    <view v-else-if="loaded && !products.length" class="empty">
      <view class="empty__title">暂无在售商品</view>
    </view>
    <view v-else class="prod-list">
      <view
        v-for="item in products"
        :key="item.id"
        class="prod-row hit"
        @click="openDetail(item.id)"
      >
        <image
          v-if="item.coverUrl"
          class="prod-cover prod-cover--md"
          :src="item.coverUrl"
          mode="aspectFill"
        />
        <ProductArt v-else tone="slate" size="md" />
        <view class="pr-info">
          <text class="pr-name">{{ item.name }}</text>
          <text v-if="item.subtitle" class="pr-desc">{{ item.subtitle }}</text>
          <view class="pr-foot">
            <text class="price t-17"
              ><text class="yen">¥</text>{{ money(fenToYuan(item.priceFen)) }}</text
            >
            <view v-if="!quantityOf(item.id)" class="hit" @click.stop="changeQty(item.id, 1)">
              <view class="btn btn-ghost btn-sm">加入清单</view>
            </view>
            <view v-else @click.stop>
              <QtyStepper :qty="quantityOf(item.id)" @change="changeQty(item.id, $event)" />
            </view>
          </view>
        </view>
      </view>
    </view>
    <template v-if="products.length" #footer>
      <view class="bottom-bar">
        <view class="bb-price">
          <view class="lab">已选 {{ count }} 件</view>
          <view class="num">{{ yuanFen(totalFen) }}</view>
        </view>
        <view class="btn btn-primary hit" @click="goCheckout">去结算</view>
      </view>
    </template>
  </AppFrame>
</template>
