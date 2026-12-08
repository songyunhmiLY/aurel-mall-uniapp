<script setup lang="ts">
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { apiErrorMessage } from '@/api/http'
import { fetchMessages, markMessagesRead } from '@/api/messages'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { openMiniProgramPage } from '@/navigation/routes'
import { useMessageStore } from '@/stores/messages'
import { MESSAGE_CATEGORY_LABELS, type UserMessage } from '@/types/message'

const PAGE_SIZE = 20

const filters: { id: '' | 'order' | 'wallet'; label: string }[] = [
  { id: '', label: '全部' },
  { id: 'order', label: '交易' },
  { id: 'wallet', label: '资金' },
]

const messages = useMessageStore()
const category = ref<'' | 'order' | 'wallet'>('')
const items = ref<UserMessage[]>([])
const total = ref(0)
const page = ref(1)
const loaded = ref(false)
const loading = ref(false)
const errorText = ref('')

const hasMore = computed(() => items.value.length < total.value)

onLoad(() => {
  void reload()
})

onPullDownRefresh(() => {
  void reload().finally(() => uni.stopPullDownRefresh())
})

onReachBottom(() => {
  if (!hasMore.value || loading.value) return
  void load(page.value + 1, true)
})

async function reload() {
  page.value = 1
  await load(1, false)
}

async function load(nextPage: number, append: boolean) {
  if (loading.value) return
  loading.value = true
  errorText.value = ''
  try {
    const result = await fetchMessages(nextPage, PAGE_SIZE, category.value || undefined)
    items.value = append ? items.value.concat(result.items) : result.items
    total.value = result.total
    page.value = result.page
    if (!append) void markAllRead()
  } catch (error) {
    if (!append) {
      items.value = []
      total.value = 0
    }
    errorText.value = apiErrorMessage(error, '消息加载失败')
  } finally {
    loading.value = false
    loaded.value = true
  }
}

/**
 * 列表已经渲染出来后再推「上次查看时间」，
 * 这样本次进来仍能看出哪几条是新的，红点则立即消失。
 */
async function markAllRead() {
  messages.clear()
  try {
    await markMessagesRead()
  } catch {
    // 标记失败时红点会在下次进入重新出现，不打断阅读。
  }
}

function switchCategory(next: '' | 'order' | 'wallet') {
  if (category.value === next) return
  category.value = next
  items.value = []
  total.value = 0
  loaded.value = false
  void reload()
}

function openMessage(item: UserMessage) {
  if (!item.linkPage) return
  openMiniProgramPage(item.linkPage)
}

/** 服务端给的是 ISO 时间，列表只显示到分钟。 */
function timeText(iso: string): string {
  const value = new Date(iso)
  if (Number.isNaN(value.getTime())) return ''
  const pad = (input: number) => String(input).padStart(2, '0')
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(
    value.getHours(),
  )}:${pad(value.getMinutes())}`
}
</script>

<template>
  <AppFrame auth title="系统通知">
    <view class="msg-filters">
      <text
        v-for="item in filters"
        :key="item.id"
        class="tag hit"
        :class="{ 'tag-gold': category === item.id }"
        @click="switchCategory(item.id)"
        >{{ item.label }}</text
      >
    </view>
    <view v-if="errorText" class="pad">
      <view class="notice">{{ errorText }}</view>
    </view>
    <view v-if="loaded && !items.length && !errorText" class="empty">
      <view class="empty__title">暂无消息</view>
      <view class="empty__text">订单与资金变动会在这里通知你</view>
    </view>
    <view
      v-for="item in items"
      :key="item.id"
      class="msg-card"
      :class="{ hit: !!item.linkPage }"
      @click="openMessage(item)"
    >
      <view class="mc-head">
        <view class="mc-title-wrap">
          <text v-if="!item.read" class="mc-dot" />
          <text class="mc-title" :class="{ 'mc-title--unread': !item.read }">{{ item.title }}</text>
        </view>
        <text class="mc-time">{{ timeText(item.createdAt) }}</text>
      </view>
      <text class="mc-body">{{ item.body }}</text>
      <view class="mc-foot">
        <text class="tag">{{ MESSAGE_CATEGORY_LABELS[item.category] }}</text>
        <text v-if="item.linkPage" class="mc-go">查看详情 ›</text>
      </view>
    </view>
    <view v-if="hasMore" class="pad">
      <view class="btn btn-ghost btn-block hit" @click="load(page + 1, true)">
        {{ loading ? '加载中' : '加载更多' }}
      </view>
    </view>
    <view style="height: 16px" />
  </AppFrame>
</template>

<style scoped lang="scss">
.msg-filters {
  display: flex;
  flex-direction: row;
  gap: 8px;
  padding: 12px 16px 4px;
}

.msg-card {
  margin: 12px 16px 0;
  padding: 14px 16px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  display: flex;
  flex-direction: column;
}

.mc-head {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.mc-title-wrap {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.mc-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--alert);
  flex-shrink: 0;
}

.mc-title {
  font-size: 15px;
  color: var(--text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.mc-title--unread {
  font-weight: 600;
}

.mc-time {
  font-size: 12px;
  color: var(--muted-2);
  flex-shrink: 0;
}

.mc-body {
  margin-top: 8px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--muted);
}

.mc-foot {
  margin-top: 10px;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.mc-go {
  font-size: 13px;
  color: var(--gold-d);
}
</style>
