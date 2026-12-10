<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ref } from 'vue'
import { fenToYuan, fetchProducts } from '@/api/product'
import { sessionErrorMessage } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { money } from '@/demo/format'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { useSettingsStore } from '@/stores/settings'
import type { ProductView, ProductZone } from '@/types/product'

const settings = useSettingsStore()
const zone = ref<ProductZone>('mall')
const products = ref<ProductView[]>([])
const loaded = ref(false)
const errorText = ref('')
onLoad((query) => {
  zone.value = query?.zone === 'startup' ? 'startup' : 'mall'
  void load()
})

onShow(() => {
  if (loaded.value) void load()
})

async function load() {
  errorText.value = ''
  try {
    products.value = await fetchProducts(zone.value)
  } catch (error) {
    products.value = []
    errorText.value = sessionErrorMessage(error, '商品加载失败')
  } finally {
    loaded.value = true
  }
}

function pvText(pvFen: number | null): string {
  return pvFen == null ? '—' : money(fenToYuan(pvFen))
}

function openDetail(id: string) {
  openPage(withQuery(routes.productDetail, { id, zone: zone.value }))
}
</script>

<template>
  <AppFrame :title="zone === 'startup' ? '甄选专区' : '商品'" :show-cart="zone === 'mall'">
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
        <view class="pr-info">
          <text class="pr-name">{{ item.name }}</text>
          <text v-if="item.subtitle" class="pr-desc">{{ item.subtitle }}</text>
          <view class="price-pv mt-8">
            <text class="price">¥{{ money(fenToYuan(item.priceFen)) }}</text>
            <text v-if="zone === 'mall' && !settings.mallOpen" class="pv-badge"
              >PV {{ pvText(item.pvFen) }}</text
            >
          </view>
        </view>
      </view>
    </view>
  </AppFrame>
</template>
