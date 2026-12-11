<script setup lang="ts">
import { computed } from 'vue'
import ProductArt from '@/components/visual/ProductArt.vue'
import { formatFen, money } from '@/demo/format'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { useAccessStore } from '@/stores/access'
import type { ProductView } from '@/types/product'

const props = defineProps<{ products: ProductView[] }>()

const access = useAccessStore()

const startup = computed(() =>
  access.displayMallOpen ? [] : props.products.filter((item) => item.zone === 'startup'),
)
const feed = computed(() =>
  access.displayMallOpen ? props.products.filter((item) => item.zone !== 'startup') : props.products,
)

function openProduct(item: ProductView) {
  openPage(withQuery(routes.productDetail, { id: item.id, zone: item.zone }))
}

function openMall() {
  openPage(routes.mall)
}
</script>

<template>
  <view v-if="startup.length" class="home-block">
    <view class="hb-head">
      <text class="hb-title">甄选专区</text>
      <text class="hb-more hit" @click="openPage(routes.shop)">全部 ›</text>
    </view>
    <scroll-view class="startup-rail" scroll-x :show-scrollbar="false">
      <view class="sr-track">
        <view v-for="item in startup" :key="item.id" class="sr-card hit" @click="openProduct(item)">
          <view class="sr-art">
            <image v-if="item.coverUrl" class="prod-cover" :src="item.coverUrl" mode="aspectFill" />
            <ProductArt v-else tone="olive" />
            <text class="zone-badge is-startup">甄选专区</text>
          </view>
          <text class="sr-name">{{ item.name }}</text>
          <text class="sr-price"><text class="yen">¥</text>{{ money(item.priceFen / 100) }}</text>
        </view>
      </view>
    </scroll-view>
  </view>

  <view v-if="feed.length" class="home-block">
    <view class="hb-head">
      <text class="hb-title">全部好物</text>
      <text class="hb-more hit" @click="openMall">进商城 ›</text>
    </view>
    <view class="prod-grid prod-grid--home">
      <view v-for="item in feed" :key="item.id" class="prod-tile hit" @click="openProduct(item)">
        <view class="pt-cover">
          <image v-if="item.coverUrl" class="prod-cover" :src="item.coverUrl" mode="aspectFill" />
          <ProductArt v-else :tone="item.zone === 'startup' ? 'olive' : 'slate'" />
          <text class="zone-badge" :class="`is-${item.zone}`">{{
            item.zone === 'startup' ? '甄选专区' : '会员专享'
          }}</text>
        </view>
        <view class="pt-body">
          <text class="pt-name">{{ item.name }}</text>
          <view class="price-pv mt-8">
            <text class="price t-16"
              ><text class="yen">¥</text>{{ money(item.priceFen / 100) }}</text
            >
            <text v-if="item.zone === 'mall' && !access.displayMallOpen" class="pv-badge"
              >PV {{ formatFen(item.pvFen ?? 0) }}</text
            >
            <text v-else-if="item.zone === 'startup'" class="pt-tag">成为会员</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
