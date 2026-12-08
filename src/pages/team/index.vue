<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { fetchTeam } from '@/api/team'
import { sessionErrorMessage } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import SkeletonCard from '@/components/common/SkeletonCard.vue'
import MarketOverview from '@/components/team/MarketOverview.vue'
import MarketStatus from '@/components/team/MarketStatus.vue'
import { usePreviewStore } from '@/stores/preview'
import { useUserStore } from '@/stores/user'
import type { TeamOverview } from '@/types/team'

const preview = usePreviewStore()
const user = useUserStore()
const overview = ref<TeamOverview | null>(null)
const errorText = ref('')
const loading = ref(false)

const displayName = computed(() => user.nickname || preview.profile.name || '访客')
const initial = computed(() => displayName.value.slice(0, 1) || '客')

onShow(() => {
  if (!user.token) return
  void load()
})

async function load() {
  errorText.value = ''
  loading.value = true
  try {
    overview.value = await fetchTeam()
  } catch (error) {
    overview.value = null
    errorText.value = sessionErrorMessage(error, '创业团队加载失败')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AppFrame auth title="创业团队">
    <view v-if="loading && !overview" class="pad skeleton-stack">
      <SkeletonCard variant="profile" />
      <SkeletonCard variant="metrics" />
      <SkeletonCard variant="metrics" />
    </view>
    <view v-else-if="errorText" class="pad">
      <view class="notice">{{ errorText }}</view>
    </view>
    <template v-else>
      <MarketOverview
        :name="displayName"
        :initial="initial"
        :membership="preview.isMember ? '会员' : '尚未成为会员'"
        :markets="overview ? overview.markets : null"
        :market-count="overview ? overview.marketCount : null"
        :total-performance-fen="overview ? overview.totalPerformanceFen : null"
      />
      <MarketStatus :markets="overview ? overview.markets : null" />
    </template>
  </AppFrame>
</template>
