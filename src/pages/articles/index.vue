<script setup lang="ts">
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { fetchHomeArticles } from '@/api/home'
import { apiErrorMessage } from '@/api/http'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { formatInstant } from '@/demo/format'
import { homeArticleKindClass, homeArticleKindLabel } from '@/home/labels'
import { openPage, routes, withId } from '@/navigation/routes'
import type { HomeArticleKind, HomeArticleSummary } from '@/types/home'

const PAGE_SIZE = 20
const filters: { id: '' | HomeArticleKind; label: string }[] = [
  { id: '', label: '全部' },
  { id: 'article', label: '文章' },
  { id: 'news', label: '新闻' },
  { id: 'notice', label: '通知' },
]

const kind = ref<'' | HomeArticleKind>('')
const items = ref<HomeArticleSummary[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)
const loaded = ref(false)
const errorText = ref('')
const hasMore = computed(() => items.value.length < total.value)

onLoad(() => {
  void reload()
})

onPullDownRefresh(() => {
  void reload().finally(() => uni.stopPullDownRefresh())
})

onReachBottom(() => {
  if (hasMore.value && !loading.value) void load(page.value + 1, true)
})

async function reload(): Promise<void> {
  page.value = 1
  await load(1, false)
}

async function load(nextPage: number, append: boolean): Promise<void> {
  if (loading.value) return
  loading.value = true
  errorText.value = ''
  try {
    const result = await fetchHomeArticles(nextPage, PAGE_SIZE, kind.value || undefined)
    const incoming = uniqueItems(result.items)
    items.value = append ? uniqueItems(items.value.concat(incoming)) : incoming
    total.value = result.total
    page.value = result.page
  } catch (error) {
    if (!append) {
      items.value = []
      total.value = 0
    }
    errorText.value = apiErrorMessage(error, '资讯加载失败')
  } finally {
    loading.value = false
    loaded.value = true
  }
}

function uniqueItems(list: HomeArticleSummary[]): HomeArticleSummary[] {
  const seen = new Set<string>()
  return list.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

function switchKind(next: '' | HomeArticleKind): void {
  if (kind.value === next) return
  kind.value = next
  items.value = []
  total.value = 0
  loaded.value = false
  void reload()
}

function openArticle(item: HomeArticleSummary): void {
  openPage(withId(routes.articleDetail, item.id))
}
</script>

<template>
  <AppFrame title="资讯知识">
    <view class="articles-page">
    <view class="articles-intro">
      <text class="articles-intro__title">通知、文章与新闻</text>
      <text class="articles-intro__desc">平台最新动态与知识内容，都在这里</text>
    </view>

    <view class="article-filters">
      <text
        v-for="item in filters"
        :key="item.label"
        class="article-filter hit"
        :class="{ 'article-filter--active': kind === item.id }"
        @click="switchKind(item.id)"
      >
        {{ item.label }}
      </text>
    </view>

    <view v-if="errorText" class="article-error">
      <text>{{ errorText }}</text>
      <text class="article-error__retry hit" @click="reload">重试</text>
    </view>

    <view v-for="item in items" :key="item.id" class="article-card hit" @click="openArticle(item)">
      <image v-if="item.coverUrl" class="article-card__cover" :src="item.coverUrl" mode="aspectFill" />
      <view class="article-card__body">
        <view class="article-card__meta">
          <text class="article-kind" :class="homeArticleKindClass(item.kind)">
            {{ homeArticleKindLabel(item.kind) }}
          </text>
          <text class="article-date">{{ formatInstant(item.publishedAt) }}</text>
        </view>
        <text class="article-card__title">{{ item.title }}</text>
        <text class="article-card__summary">{{ item.summary }}</text>
      </view>
      <text class="article-card__arrow">›</text>
    </view>

    <view v-if="loaded && !items.length && !errorText" class="article-empty">
      <text class="article-empty__title">暂无内容</text>
      <text class="article-empty__desc">新的资讯和知识会在这里发布</text>
    </view>

    <view v-if="hasMore" class="article-more hit" @click="load(page + 1, true)">
      {{ loading ? '加载中…' : '加载更多' }}
    </view>
    <view v-else-if="items.length" class="article-end">已经到底了</view>
    </view>
  </AppFrame>
</template>

<style scoped lang="scss">
.articles-page {
  padding: 16px;
}

.articles-intro {
  display: flex;
  flex-direction: column;
  padding: 4px 2px 16px;
}

.articles-intro__title {
  font-size: 20px;
  font-weight: 600;
  color: var(--text);
}

.articles-intro__desc {
  margin-top: 6px;
  font-size: 12px;
  color: var(--muted-2);
}

.article-filters {
  display: flex;
  flex-direction: row;
  gap: 8px;
  margin-bottom: 16px;
}

.article-filter {
  padding: 7px 16px;
  border-radius: 18px;
  background: var(--paper-2);
  color: var(--muted);
  font-size: 13px;
}

.article-filter--active {
  background: var(--ink);
  color: #fff;
}

.article-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  background: var(--danger-dim);
  color: var(--danger);
  font-size: 13px;
}

.article-error__retry {
  flex-shrink: 0;
  margin-left: 12px;
  font-weight: 600;
}

.article-card {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  padding: 14px;
  border: 1px solid rgba(228, 221, 210, 0.8);
  border-radius: var(--radius);
  background: var(--card);
  box-shadow: var(--shadow);
}

.article-card__cover {
  flex-shrink: 0;
  width: 92px;
  height: 78px;
  border-radius: 8px;
  background: var(--paper-2);
}

.article-card__body {
  flex: 1;
  min-width: 0;
}

.article-card__meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.article-kind {
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--paper-2);
  color: var(--ink-soft);
  font-size: 10px;
}

.article-kind.is-notice {
  background: var(--gold-dim);
  color: var(--gold-d);
}

.article-kind.is-article {
  background: rgba(63, 107, 103, 0.1);
  color: #3f6b67;
}

.article-kind.is-news {
  background: rgba(64, 112, 157, 0.1);
  color: #40709d;
}

.article-date {
  color: var(--muted-2);
  font-size: 10px;
}

.article-card__title {
  display: block;
  margin-top: 7px;
  overflow: hidden;
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.article-card__summary {
  display: -webkit-box;
  margin-top: 5px;
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.article-card__arrow {
  flex-shrink: 0;
  color: var(--muted-2);
  font-size: 22px;
}

.article-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 72px 16px;
}

.article-empty__title {
  color: var(--ink-soft);
  font-size: 15px;
  font-weight: 600;
}

.article-empty__desc {
  margin-top: 8px;
  color: var(--muted-2);
  font-size: 12px;
}

.article-more,
.article-end {
  padding: 18px 0 28px;
  text-align: center;
  color: var(--muted-2);
  font-size: 12px;
}
</style>
