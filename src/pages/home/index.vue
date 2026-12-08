<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref, watch } from 'vue'
import { fetchHomeArticles, fetchHomeBanners, fetchHomeTickers } from '@/api/home'
import { fetchProducts } from '@/api/product'
import { walletAccount } from '@/api/wallet'
import { fetchWelfareEntry } from '@/api/welfare'
import { ensureLogin } from '@/auth/require-login'
import AppFrame from '@/components/chrome/AppFrame.vue'
import HomeBanner from '@/components/home/HomeBanner.vue'
import HomeMarquee from '@/components/home/HomeMarquee.vue'
import HomeShopFeed from '@/components/home/HomeShopFeed.vue'
import KnowledgeList from '@/components/home/KnowledgeList.vue'
import ZoneEntries from '@/components/home/ZoneEntries.vue'
import { formatFen, greetingName } from '@/demo/format'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { usePreviewStore } from '@/stores/preview'
import { useMessageStore } from '@/stores/messages'
import { useUserStore } from '@/stores/user'
import { useWalletStore } from '@/stores/wallet'
import type { HomeArticleSummary, HomeBanner as HomeBannerItem, HomeTicker } from '@/types/home'
import type { ProductView } from '@/types/product'
import type { WelfareEntry } from '@/types/welfare'

const preview = usePreviewStore()
const user = useUserStore()
const wallets = useWalletStore()
const messages = useMessageStore()
const banners = ref<HomeBannerItem[]>([])
const tickers = ref<HomeTicker[]>([])
const articles = ref<HomeArticleSummary[]>([])
const products = ref<ProductView[]>([])
const articleTotal = ref(0)
const articlePage = ref(1)
const articlePageSize = ref(20)
const articlesLoading = ref(false)
const welfareEntry = ref<WelfareEntry | null>(null)
let homeSeq = 0
// 未登录显示「游客」，不再回退 demo 预览假昵称（Anna / Martin）。
const hello = computed(() => greetingName(user.token ? user.nickname || '用户' : '游客'))
const hasMoreArticles = computed(
  () => articlePage.value * articlePageSize.value < articleTotal.value,
)

function availableText(key: 'points' | 'withdrawable' | 'consumption'): string {
  if (!wallets.balances) return '—'
  return formatFen(walletAccount(wallets.balances, key).availableFen)
}
const sub = computed(() =>
  preview.isMember ? '会员专区与甄选专区，好物一起逛' : '甄选专区商品注册用户即可下单',
)

function refreshSignedIn() {
  // 公开内容（商品、轮播、文章、福利入口文案）游客也能浏览。
  void loadProducts()
  void loadWelfareEntry()
  void loadHomeContent()
  // 钱包、消息属于账户数据，仅登录后加载。
  if (user.token) {
    void wallets.load()
    void messages.refresh()
  } else {
    messages.clear()
  }
}

async function loadHomeContent() {
  const seq = ++homeSeq
  await Promise.all([loadBanners(seq), loadTickers(seq), loadArticles(seq, 1, false)])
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

async function loadArticles(seq: number, page: number, append: boolean) {
  if (append && articlesLoading.value) return
  articlesLoading.value = true
  try {
    const result = await fetchHomeArticles(page)
    if (seq !== homeSeq) return
    const incoming = uniqueArticles(result.items)
    articles.value = append ? uniqueArticles(articles.value.concat(incoming)) : incoming
    articleTotal.value = result.total
    articlePage.value = result.page
    articlePageSize.value = result.pageSize
  } catch {
    // 刷新失败时保留上一次的列表；还没有读到过时保持空白。
  } finally {
    if (seq === homeSeq) articlesLoading.value = false
  }
}

function uniqueArticles(items: HomeArticleSummary[]): HomeArticleSummary[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

function goMallSearch() {
  openPage(withQuery(routes.mall, { focus: '1' }))
}

function loadMoreArticles() {
  if (!hasMoreArticles.value || articlesLoading.value) return
  void loadArticles(homeSeq, articlePage.value + 1, true)
}

/** 资产条是钱包入口：游客点击时先登录，登录后回跳首页再继续。 */
function openWalletStrip() {
  if (ensureLogin()) openPage(routes.wallet)
}

async function loadWelfareEntry() {
  try {
    welfareEntry.value = await fetchWelfareEntry()
  } catch {
    // 读取失败时保留上一次的入口。还没有读到过时，卡片不展示配置文案和图片。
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
        <text class="hh-tag" :class="{ 'is-member': preview.isMember }">{{
          !user.token ? '游客' : preview.isMember ? '会员' : '注册用户'
        }}</text>
      </view>
      <text class="home-sub">{{ sub }}</text>
      <view class="home-search hit" @click="goMallSearch">
        <text class="hs-ico">搜</text>
        <text class="hs-ph">搜索商品，甄选专区固定单价</text>
        <text class="hs-go">搜索</text>
      </view>
      <view class="asset-strip hit" @click="openWalletStrip">
        <view class="as-item">
          <text class="as-lab">积分</text>
          <text class="as-num">{{ availableText('points') }}</text>
        </view>
        <view class="as-item">
          <text class="as-lab">提现</text>
          <text class="as-num">{{ availableText('withdrawable') }}</text>
        </view>
        <view class="as-item">
          <text class="as-lab">消费</text>
          <text class="as-num">{{ availableText('consumption') }}</text>
        </view>
      </view>
    </view>
    <HomeBanner :items="banners" />
    <HomeMarquee :items="tickers" />
    <ZoneEntries :welfare-entry="welfareEntry" />
    <HomeShopFeed :products="products" />
    <KnowledgeList
      :items="articles"
      :has-more="hasMoreArticles"
      :loading-more="articlesLoading"
      @more="loadMoreArticles"
    />
  </AppFrame>
</template>
