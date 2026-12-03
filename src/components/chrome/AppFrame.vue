<script setup lang="ts">
import { computed, ref } from 'vue'
import LockPanel from '@/components/common/LockPanel.vue'
import { openPage, routes, type TabKey } from '@/navigation/routes'
import { usePreviewStore } from '@/stores/preview'
import NavBar from './NavBar.vue'
import StatusBar from './StatusBar.vue'
import TabBar from './TabBar.vue'

const props = withDefaults(
  defineProps<{
    title: string
    tab?: TabKey | ''
    back?: boolean
    ink?: boolean
    showCart?: boolean
    bell?: boolean
    guestOk?: boolean
  }>(),
  {
    tab: '',
    back: undefined,
    ink: false,
    showCart: false,
    bell: false,
    guestOk: false,
  },
)

const preview = usePreviewStore()
const showBack = computed(() => (props.back == null ? !props.tab : props.back))
const locked = computed(() => !props.guestOk && !preview.loggedIn)

// 小程序端全局 navigationStyle=custom，系统状态栏悬浮在内容上；
// 用一条与导航栏同色的深色占位条让出状态栏高度，系统状态栏文字/图标
// 会跟随 navigationBarTextStyle=white 呈浅色，与页面头部融为一体。
// H5 用模拟 StatusBar，无需处理。
const statusBarHeight = ref(0)
// #ifdef MP-WEIXIN
try {
  statusBarHeight.value = uni.getSystemInfoSync().statusBarHeight ?? 0
} catch {
  statusBarHeight.value = 0
}
// #endif

function goLogin() {
  openPage(routes.login)
}
</script>

<template>
  <view class="frame" :class="{ 'frame--ink': ink }">
    <!-- #ifdef MP-WEIXIN -->
    <view
      v-if="statusBarHeight"
      class="mp-status-bar"
      :style="{ height: `${statusBarHeight}px` }"
    />
    <!-- #endif -->
    <!-- #ifdef H5 -->
    <StatusBar />
    <!-- #endif -->
    <NavBar :title="title" :back="showBack" :show-cart="showCart" :show-bell="bell" />
    <view class="frame__body">
      <view v-if="locked && preview.entering" class="empty">
        <view class="empty__title">正在进入预览</view>
      </view>
      <LockPanel
        v-else-if="locked"
        title="请先登录"
        text="登录后即可查看首页、商城、钱包与个人中心。"
        action="去登录"
        @action="goLogin"
      />
      <slot v-else />
    </view>
    <slot v-if="!locked" name="footer" />
    <TabBar v-if="tab" :current="tab" />
    <view v-if="!locked" class="frame__overlay">
      <slot name="overlay" />
    </view>
  </view>
</template>
