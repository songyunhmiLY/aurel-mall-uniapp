<script setup lang="ts">
import { openPage, routes } from '@/navigation/routes'
import { useCartStore } from '@/stores/cart'
import { useMessageStore } from '@/stores/messages'
import SvgIcon from '@/components/common/SvgIcon.vue'

defineProps<{ title: string; back: boolean; showCart: boolean; showBell: boolean }>()

const cart = useCartStore()
const messages = useMessageStore()

/** 小程序 image 无法继承 CSS currentColor，导航栏固定浅色（--ink 底上的 #f3f6f7）。 */
const NAV = '#f3f6f7'

const ICONS = {
  back: '<svg viewBox="0 0 24 24" fill="none"><path d="M15 5L8 12l7 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 4a5 5 0 00-5 5v3.6L5.4 16h13.2L17 12.6V9a5 5 0 00-5-5z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 19a2 2 0 004 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  cart: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 7h15l-1.5 9h-12L6 7z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M6 7L5 4H3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="10" cy="20" r="1.2" fill="currentColor"/><circle cx="18" cy="20" r="1.2" fill="currentColor"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/></svg>',
  circle: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.6"/></svg>',
}

function goBack() {
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack()
    return
  }
  openPage(routes.home)
}

function goCart() {
  openPage(routes.cart)
}

function goNotices() {
  openPage(routes.notices)
}
</script>

<template>
  <view class="nav-bar">
    <view class="nav-bar__side">
      <view v-if="back" class="nav-bar__back hit" @click="goBack">
        <SvgIcon :svg="ICONS.back" :color="NAV" width="22px" height="22px" />
      </view>
    </view>
    <view class="nav-bar__title">{{ title }}</view>
    <view class="nav-bar__side nav-bar__side--right">
      <view v-if="showBell" class="nav-bar__icon hit" @click="goNotices">
        <SvgIcon :svg="ICONS.bell" :color="NAV" width="20px" height="20px" />
        <text v-if="messages.unread > 0" class="nav-dot" />
      </view>
      <view v-if="showCart" class="nav-bar__icon hit" @click="goCart">
        <SvgIcon :svg="ICONS.cart" :color="NAV" width="20px" height="20px" />
        <text v-if="cart.count" class="nav-badge">{{ cart.count }}</text>
      </view>
      <view v-else class="nav-capsule">
        <view class="nav-capsule__btn">
          <SvgIcon :svg="ICONS.dots" :color="NAV" width="18px" height="18px" />
        </view>
        <view class="nav-capsule__div" />
        <view class="nav-capsule__btn">
          <SvgIcon :svg="ICONS.circle" :color="NAV" width="14px" height="14px" />
        </view>
      </view>
    </view>
  </view>
</template>
