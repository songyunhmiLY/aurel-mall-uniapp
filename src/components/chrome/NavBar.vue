<script setup lang="ts">
import { openPage, routes } from '@/navigation/routes'
import { useCartStore } from '@/stores/cart'
import { useMessageStore } from '@/stores/messages'

defineProps<{ title: string; back: boolean; showCart: boolean; showBell: boolean }>()

const cart = useCartStore()
const messages = useMessageStore()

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
        <image class="nav-img nav-img--back" src="/static/icons/nav-back-f.png" />
      </view>
      <!-- #ifdef MP-WEIXIN -->
      <!-- 小程序右上角固定被微信原生胶囊占据，功能图标按通行做法放左侧 -->
      <view v-if="showBell" class="nav-bar__icon nav-bar__icon--lead hit" @click="goNotices">
        <image class="nav-img" src="/static/icons/nav-bell-f.png" />
        <text v-if="messages.unread > 0" class="nav-dot" />
      </view>
      <view v-if="showCart" class="nav-bar__icon nav-bar__icon--lead hit" @click="goCart">
        <image class="nav-img" src="/static/icons/nav-cart-f.png" />
        <text v-if="cart.count" class="nav-badge">{{ cart.count }}</text>
      </view>
      <!-- #endif -->
    </view>
    <view class="nav-bar__title">{{ title }}</view>
    <!-- #ifndef MP-WEIXIN -->
    <view class="nav-bar__side nav-bar__side--right">
      <view v-if="showBell" class="nav-bar__icon hit" @click="goNotices">
        <image class="nav-img" src="/static/icons/nav-bell-f.png" />
        <text v-if="messages.unread > 0" class="nav-dot" />
      </view>
      <view v-if="showCart" class="nav-bar__icon hit" @click="goCart">
        <image class="nav-img" src="/static/icons/nav-cart-f.png" />
        <text v-if="cart.count" class="nav-badge">{{ cart.count }}</text>
      </view>
      <view v-else class="nav-capsule">
        <view class="nav-capsule__btn">
          <image class="nav-img--dots" src="/static/icons/nav-dots-f.png" />
        </view>
        <view class="nav-capsule__div" />
        <view class="nav-capsule__btn">
          <image class="nav-img--circle" src="/static/icons/nav-circle-f.png" />
        </view>
      </view>
    </view>
    <!-- #endif -->
  </view>
</template>

<style scoped>
.nav-img {
  width: 20px;
  height: 20px;
  display: block;
}

.nav-img--back {
  width: 22px;
  height: 22px;
}

.nav-img--dots {
  width: 18px;
  height: 18px;
  display: block;
}

.nav-img--circle {
  width: 14px;
  height: 14px;
  display: block;
}
</style>
