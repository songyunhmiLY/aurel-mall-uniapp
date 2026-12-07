<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref, watch } from 'vue'
import { fetchHomeArticles, fetchHomeBanners, fetchHomeTickers } from '@/api/home'
import { fetchProducts } from '@/api/product'
import { walletAccount } from '@/api/wallet'
import { fetchCofounderPage } from '@/api/cofounder'
import { fetchWelfareEntry } from '@/api/welfare'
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
import type { CofounderEntry } from '@/types/cofounder'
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
const cofounderEntry = ref<CofounderEntry | null>(null)
let homeSeq = 0
const hello = computed(() => greetingName(user.nickname || preview.profile.name || '朋友'))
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
  if (!user.token) {
    clearHomeContent()
    messages.clear()
    return
  }
  void wallets.load()
  void messages.refresh()
  void loadProducts()
  void loadWelfareEntry()
  void loadCofounderEntry()
  void loadHomeContent()
}

function clearHomeContent() {
  homeSeq += 1
  banners.value = []
  tickers.value = []
  articles.value = []
  products.value = []
  articleTotal.value = 0
  articlePage.value = 1
  articlePageSize.value = 20
  articlesLoading.value = false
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
    if (seq !== homeSeq || !user.token) return
    banners.value = items
  } catch {
    // 刷新失败时保留上一次的轮播；还没有读到过时保持空白。
  }
}

async function loadTickers(seq: number) {
  try {
    const items = await fetchHomeTickers()
    if (seq !== homeSeq || !user.token) return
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
    if (seq !== homeSeq || !user.token) return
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
  if (!user.token || !hasMoreArticles.value || articlesLoading.value) return
  void loadArticles(homeSeq, articlePage.value + 1, true)
}

async function loadWelfareEntry() {
  try {
    welfareEntry.value = await fetchWelfareEntry()
  } catch {
    // 读取失败时保留上一次的入口。还没有读到过时，卡片不展示配置文案和图片。
  }
}

async function loadCofounderEntry() {
  try {
    cofounderEntry.value = (await fetchCofounderPage()).entry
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
          preview.isMember ? '会员' : '注册用户'
        }}</text>
      </view>
      <text class="home-sub">{{ sub }}</text>
      <view class="home-search hit" @click="goMallSearch">
        <text class="hs-ico">搜</text>
        <text class="hs-ph">搜索商品，甄选专区固定单价</text>
        <text class="hs-go">搜索</text>
      </view>
      <view class="asset-strip hit" @click="openPage(routes.wallet)">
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
    <ZoneEntries :welfare-entry="welfareEntry" :cofounder-entry="cofounderEntry" />
    <HomeShopFeed :products="products" />
    <KnowledgeList
      :items="articles"
      :has-more="hasMoreArticles"
      :loading-more="articlesLoading"
      @more="loadMoreArticles"
    />
  </AppFrame>
</template>
