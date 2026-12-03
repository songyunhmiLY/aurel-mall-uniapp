<script setup lang="ts">
import { computed } from 'vue'
import { yuanFen } from '@/demo/format'
import type { TeamMarket } from '@/types/team'

const props = defineProps<{
  name: string
  initial: string
  membership: string
  markets: TeamMarket[] | null
  marketCount: number | null
  totalPerformanceFen: string | null
}>()

/** 市场明细里的月度与近 7 日合计。明细不全时只按明细汇总，不猜总数。 */
/** 金额是分，量级远小于 2^53，用 Number 求和即可；BigInt 字面量旧 iOS JSCore 不支持会白屏。 */
function sumFen(markets: TeamMarket[], pick: (market: TeamMarket) => string): string {
  let total = 0
  for (const market of markets) {
    const value = Number(pick(market))
    if (Number.isFinite(value)) total += value
  }
  return String(Math.round(total))
}

const monthTotalFen = computed(() =>
  sumFen(props.markets ?? [], (market) => market.monthPerformanceFen),
)
const recent7TotalFen = computed(() =>
  sumFen(props.markets ?? [], (market) => market.recent7DaysPerformanceFen),
)
</script>

<template>
  <view class="card team-card">
    <view class="avatar">{{ initial }}</view>
    <text class="t-17 fw-6">{{ name }}（{{ membership }}）</text>
    <view class="team-stats">
      <view>
        <text class="ts-lab">我的市场</text>
        <text class="ts-num">{{ marketCount === null ? '—' : `${marketCount} 个` }}</text>
      </view>
      <view>
        <text class="ts-lab">总业绩</text>
        <text class="ts-num">{{
          totalPerformanceFen === null ? '—' : yuanFen(totalPerformanceFen)
        }}</text>
      </view>
    </view>
    <view v-if="markets && markets.length" class="team-stats team-stats--sub">
      <view>
        <text class="ts-lab">本月合计</text>
        <text class="ts-num">{{ yuanFen(monthTotalFen.toString()) }}</text>
      </view>
      <view>
        <text class="ts-lab">近 7 日合计</text>
        <text class="ts-num">{{ yuanFen(recent7TotalFen.toString()) }}</text>
      </view>
    </view>
  </view>
</template>
