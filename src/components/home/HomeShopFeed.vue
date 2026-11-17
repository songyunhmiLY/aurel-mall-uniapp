<script setup lang="ts">
import { computed } from 'vue'
import ProductArt from '@/components/visual/ProductArt.vue'
import { formatFen, money } from '@/demo/format'
import { openPage, routes, withQuery } from '@/navigation/routes'
import type { ProductView } from '@/types/product'

const props = defineProps<{ products: ProductView[] }>()

/** 创业专区横滑最多 6 件，全部好物最多 12 件；完整列表在商城页。 */
const startup = computed(() =>
  props.products.filter((item) => item.zone === 'startup').slice(0, 6),
)
const feed = computed(() => props.products.slice(0, 12))
const unitPrice = computed(() => {
  const first = startup.value[0]
  return first ? money(first.priceFen / 100) : ''
})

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
      <view class="hb-head__main">
        <text class="hb-title">创业专区</text>
        <text class="hb-sub">固定单价 ¥{{ unitPrice }} · 购买即成为会员</text>
      </view>
      <text class="hb-more hit" @click="openPage(routes.shop)">全部 ›</text>
    </view>
    <scroll-view class="startup-rail" scroll-x :show-scrollbar="false">
      <view class="sr-track">
        <view
          v-for="item in startup"
          :key="item.id"
          class="sr-card hit"
          @click="openProduct(item)"
        >
          <view class="sr-art">
            <image
              v-if="item.coverUrl"
              class="prod-cover"
              :src="item.coverUrl"
              mode="aspectFill"
            />
            <ProductArt v-else tone="olive" />
            <text class="zone-badge is-startup">创业专区</text>
          </view>
          <text class="sr-name">{{ item.name }}</text>
          <text class="sr-price"
            ><text class="yen">¥</text>{{ money(item.priceFen / 100) }}</text
          >
        </view>
      </view>
    </scroll-view>
  </view>

  <view v-if="feed.length" class="home-block">
    <view class="hb-head">
      <view class="hb-head__main">
        <text class="hb-title">全部好物</text>
        <text class="hb-sub">创业专区与会员商城一起逛</text>
      </view>
      <text class="hb-more hit" @click="openMall">进商城 ›</text>
    </view>
    <view class="prod-grid prod-grid--home">
      <view
        v-for="item in feed"
        :key="item.id"
        class="prod-tile hit"
        @click="openProduct(item)"
      >
        <view class="pt-cover">
          <image v-if="item.coverUrl" class="prod-cover" :src="item.coverUrl" mode="aspectFill" />
          <ProductArt v-else :tone="item.zone === 'startup' ? 'olive' : 'slate'" />
          <text class="zone-badge" :class="`is-${item.zone}`">{{
            item.zone === 'startup' ? '创业专区' : '会员专享'
          }}</text>
        </view>
        <view class="pt-body">
          <text class="pt-name">{{ item.name }}</text>
          <view class="price-pv mt-8">
            <text class="price t-16"
              ><text class="yen">¥</text>{{ money(item.priceFen / 100) }}</text
            >
            <text v-if="item.zone === 'mall'" class="pv-badge"
              >PV {{ formatFen(item.pvFen ?? 0) }}</text
            >
            <text v-else class="pt-tag">成为会员</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
