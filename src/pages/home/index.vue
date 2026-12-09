<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref, watch } from 'vue'
import { fetchHomeBanners, fetchHomeTickers } from '@/api/home'
import { fetchProducts } from '@/api/product'
import { fetchWelfareStatus } from '@/api/welfare'
import AppFrame from '@/components/chrome/AppFrame.vue'
import HomeBanner from '@/components/home/HomeBanner.vue'
import HomeMarquee from '@/components/home/HomeMarquee.vue'
import HomeShopFeed from '@/components/home/HomeShopFeed.vue'
import MineIcon from '@/components/mine/MineIcon.vue'
import { greetingName } from '@/demo/format'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { useMessageStore } from '@/stores/messages'
import { useSettingsStore } from '@/stores/settings'
import { useUserStore } from '@/stores/user'
import { useWalletStore } from '@/stores/wallet'
import type { HomeBanner as HomeBannerItem, HomeTicker } from '@/types/home'
import type { ProductView } from '@/types/product'
import type { WelfareStatus } from '@/types/welfare'

const user = useUserStore()
const wallets = useWalletStore()
const messages = useMessageStore()
const settings = useSettingsStore()
const banners = ref<HomeBannerItem[]>([])
const tickers = ref<HomeTicker[]>([])
const products = ref<ProductView[]>([])
const welfareStatus = ref<WelfareStatus | null>(null)
let homeSeq = 0
// 未登录显示「游客」，不再回退本地假昵称。
const hello = computed(() => greetingName(user.token ? user.nickname || '用户' : '游客'))
const canGrabWelfare = computed(() => !settings.mallOpen)
const welfareEntryAnimated = computed(() => Boolean(user.token && welfareStatus.value?.eligible))

function refreshSignedIn() {
  // 公开内容（商品、轮播）游客也能浏览。
  void loadProducts()
  void loadHomeContent()
  // 钱包、消息属于账户数据，仅登录后加载。
  if (user.token) {
    void wallets.load()
    void messages.refresh()
    void loadWelfareStatus()
  } else {
    messages.clear()
    welfareStatus.value = null
  }
}

async function loadHomeContent() {
  const seq = ++homeSeq
  await Promise.all([loadBanners(seq), loadTickers(seq)])
}

async function loadProducts() {
  try {
    // 首页只展示管理端勾选了「首页展示」的商品，顺序沿用商城配置的混排顺序。
    products.value = await fetchProducts('all', { home: true })
  } catch {
    // 商品流读取失败时保留上一次的结果；还没有读到过时该模块不展示。
  }
}

async function loadBanners(seq: number) {
  try {
    const items = await fetchHomeBanners()
    if (seq !== homeSeq) return
    banners.value = items
  } catch {
    // 刷新失败时保留上一次的轮播；还没有读到过时保持空白。
  }
}

async function loadTickers(seq: number) {
  try {
    const items = await fetchHomeTickers()
    if (seq !== homeSeq) return
    tickers.value = items
  } catch {
    // 刷新失败时保留上一次的字幕；还没有读到过时保持空白。
  }
}

function goMallSearch() {
  openPage(withQuery(routes.mall, { focus: '1' }))
}

/** 红包入口点击跳福利专场页。 */
function openWelfare() {
  openPage(routes.welfare)
}

async function loadWelfareStatus() {
  try {
    welfareStatus.value = await fetchWelfareStatus()
  } catch {
    // 读取失败时保留静态入口，不影响游客和无资格用户进入。
    welfareStatus.value = null
  }
}

onShow(() => {
  refreshSignedIn()
})

watch(
  () => user.token,
  () => {
    refreshSignedIn()
  },
)
</script>

<template>
  <AppFrame title="康链荟" tab="home" bell>
    <view class="home-hero">
      <view class="hh-top">
        <view class="hh-top__main">
          <text class="home-kicker">KANGLINK · 科技健康</text>
          <text class="home-hello">{{ hello }}</text>
        </view>
        <view
          v-if="canGrabWelfare"
          class="hh-welfare hit"
          :class="{ 'hh-welfare--eligible': welfareEntryAnimated }"
          @click="openWelfare"
        >
          <view class="hw-gift">
            <view class="hw-bow hw-bow--l" />
            <view class="hw-bow hw-bow--r" />
            <view class="hw-box"><view class="hw-ribbon" /></view>
          </view>
          <text class="hw-label">每日福利</text>
        </view>
      </view>
      <view class="home-search hit" @click="goMallSearch">
        <text class="hs-ico">搜</text>
        <text class="hs-ph">搜索商品</text>
        <text class="hs-go">搜索</text>
      </view>
    </view>
    <HomeBanner :items="banners" />
    <HomeMarquee :items="tickers" />
    <view class="home-quick-card">
      <view class="home-quick hit" @click="openPage(routes.articles)">
        <view class="home-quick__icon home-quick__icon--bell">
          <MineIcon name="bell" color="#3f6b67" :size="23" />
        </view>
        <view class="home-quick__body">
          <text class="home-quick__title">通知资讯</text>
          <text class="home-quick__desc">最新动态，及时掌握</text>
        </view>
        <text class="home-quick__arrow">›</text>
      </view>
      <view class="home-quick__divider" />
      <view class="home-quick hit" @click="openPage(routes.service)">
        <view class="home-quick__icon home-quick__icon--help">
          <MineIcon name="service" color="#3f6b67" :size="23" />
        </view>
        <view class="home-quick__body">
          <text class="home-quick__title">帮助中心</text>
          <text class="home-quick__desc">您的问题，我们来解答</text>
        </view>
        <text class="home-quick__arrow">›</text>
      </view>
    </view>
    <HomeShopFeed :products="products" />
  </AppFrame>
</template>
