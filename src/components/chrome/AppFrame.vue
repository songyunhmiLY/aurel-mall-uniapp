<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ensureLogin } from '@/auth/require-login'
import type { TabKey } from '@/navigation/routes'
import { useUserStore } from '@/stores/user'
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
    /** 兼容旧调用：游客是否可进。现在默认可浏览，仅作保留不再参与锁定。 */
    guestOk?: boolean
    /** 需要登录才能访问：游客进入时跳登录页，登录后回跳本页。 */
    auth?: boolean
  }>(),
  {
    tab: '',
    back: undefined,
    ink: false,
    showCart: false,
    bell: false,
    guestOk: false,
    auth: false,
  },
)

const user = useUserStore()
const showBack = computed(() => (props.back == null ? !props.tab : props.back))

// 需要认证的页面：进入时（或令牌被清空时）统一引导登录。
// 用一个惰性标记避免「登录后回跳本页」时因 watch 再次触发跳登录。
function guardAuth() {
  if (props.auth && !user.token) ensureLogin()
}
onMounted(guardAuth)
watch(
  () => user.token,
  (token) => {
    if (props.auth && !token) ensureLogin()
  },
)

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
      <slot />
    </view>
    <slot name="footer" />
    <TabBar v-if="tab" :current="tab" />
    <view class="frame__overlay">
      <slot name="overlay" />
    </view>
  </view>
</template>
