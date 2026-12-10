<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { fenToYuan, fetchProducts } from '@/api/product'
import { sessionErrorMessage } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import ProductArt from '@/components/visual/ProductArt.vue'
import { money } from '@/demo/format'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { useAccessStore } from '@/stores/access'
import { useSettingsStore } from '@/stores/settings'
import type { ProductView } from '@/types/product'

const access = useAccessStore()
const settings = useSettingsStore()
const products = ref<ProductView[]>([])
const category = ref('全部')
const keyword = ref('')
const searchFocus = ref(false)
const loaded = ref(false)
const errorText = ref('')

const categories = computed(() => {
  const names = products.value.map((item) => item.categoryName).filter(Boolean)
  const unique = [...new Set(names)]
  return unique.length ? ['全部', ...unique] : []
})

const startupCount = computed(() =>
  settings.mallOpen ? 0 : products.value.filter((item) => item.zone === 'startup').length,
)

const visible = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  const picked = category.value
  return products.value.filter((item) => {
    if (settings.mallOpen && item.zone === 'startup') return false
    // 分类只筛会员商城商品。甄选专区商品没有分类，选了分类也留在列表里。
    if (picked !== '全部' && item.zone === 'mall' && item.categoryName !== picked) return false
    if (!text) return true
    return `${item.name} ${item.subtitle}`.toLowerCase().includes(text)
  })
})

onLoad((query) => {
  searchFocus.value = query?.focus === '1'
})

onShow(() => {
  void load()
})

async function load() {
  errorText.value = ''
  try {
    products.value = await fetchProducts('all')
    if (!categories.value.includes(category.value)) category.value = '全部'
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

function openDetail(item: ProductView) {
  openPage(withQuery(routes.productDetail, { id: item.id, zone: item.zone }))
}

function clearSearch() {
  keyword.value = ''
}
</script>

<template>
  <AppFrame title="商城" tab="mall" show-cart>
    <view class="mall-search">
      <text class="ms-ico">搜</text>
      <input
        v-model="keyword"
        class="ms-input"
        type="text"
        confirm-type="search"
        placeholder="搜索商品名称"
        placeholder-class="ms-ph"
        :focus="searchFocus"
      />
      <text v-if="keyword" class="ms-clear hit" @click="clearSearch">清空</text>
    </view>

    <view v-if="errorText" class="empty">
      <view class="empty__title">暂时无法加载</view>
      <view class="empty__text">{{ errorText }}</view>
    </view>
    <view v-else-if="loaded && !products.length" class="empty">
      <view class="empty__title">暂无在售商品</view>
    </view>
    <template v-else>
      <view class="mall-stat">
        <text class="mst-main">{{ visible.length }} 件好物</text>
        <text v-if="startupCount" class="mst-sub">含甄选专区 {{ startupCount }} 件 · 固定单价</text>
      </view>
      <view v-if="categories.length > 1" class="cats">
        <view
          v-for="item in categories"
          :key="item"
          class="cat-chip hit"
          :class="{ 'is-active': item === category }"
          @click="category = item"
        >
          {{ item }}
        </view>
      </view>
      <view v-if="loaded && !visible.length" class="empty">
        <view class="empty__title">没有找到相关商品</view>
        <view class="empty__text">换个关键词试试。</view>
      </view>
      <view v-else class="prod-grid">
        <view
          v-for="item in visible"
          :key="item.id"
          class="prod-tile hit"
          @click="openDetail(item)"
        >
          <view class="pt-cover">
            <image v-if="item.coverUrl" class="prod-cover" :src="item.coverUrl" mode="aspectFill" />
            <ProductArt v-else tone="slate" />
            <text class="zone-badge" :class="`is-${item.zone}`">{{
              item.zone === 'startup' ? '甄选专区' : '会员专享'
            }}</text>
          </view>
          <view class="pt-body">
            <text class="pt-name">{{ item.name }}</text>
            <view class="price-pv mt-8">
              <text class="price t-16"
                ><text class="yen">¥</text>{{ money(fenToYuan(item.priceFen)) }}</text
              >
              <text v-if="item.zone === 'mall' && !settings.mallOpen" class="pv-badge"
                >PV {{ pvText(item.pvFen) }}</text
              >
              <text v-else-if="item.zone === 'startup'" class="pt-tag">成为会员</text>
            </view>
            <text v-if="item.zone === 'mall' && !access.canBuyMall" class="pt-lock"
              >仅会员可下单</text
            >
          </view>
        </view>
      </view>
    </template>
  </AppFrame>
</template>
