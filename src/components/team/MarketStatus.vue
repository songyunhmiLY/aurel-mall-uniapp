<script setup lang="ts">
import { yuanFen } from '@/demo/format'
import { openPage, routes } from '@/navigation/routes'
import type { TeamMarket } from '@/types/team'

defineProps<{ markets: TeamMarket[] | null }>()
</script>

<template>
  <view>
    <view class="section-title">市场情况</view>
    <view v-if="markets === null" class="skeleton-stack pad">
      <view class="skeleton-card">
        <view class="skeleton-row">
          <view class="skeleton skeleton-avatar" />
          <view class="skeleton skeleton-line skeleton-line--short" />
        </view>
        <view class="skeleton skeleton-block" />
      </view>
    </view>
    <view v-else-if="markets.length === 0" class="empty">
      <view class="empty__title">还没有下级市场</view>
      <view class="empty__text">获得邀请码后，下级订单会计入你的市场业绩。</view>
      <view class="btn btn-primary hit" @click="openPage(routes.invite)">查看我的邀请码</view>
    </view>
    <view v-else class="market-list">
      <view v-for="(item, index) in markets" :key="`${index}-${item.name}`" class="market-card">
        <view class="mc-head">
          <view class="tr-av">{{ item.name.slice(0, 1) }}</view>
          <text class="fw-6">{{ item.name }}</text>
        </view>
        <view class="mc-metrics">
          <view>
            <text class="mc-lab">本月</text>
            <text class="mc-num">{{ yuanFen(item.monthPerformanceFen) }}</text>
          </view>
          <view>
            <text class="mc-lab">最近 7 天</text>
            <text class="mc-num">{{ yuanFen(item.recent7DaysPerformanceFen) }}</text>
          </view>
          <view>
            <text class="mc-lab">当日</text>
            <text class="mc-num">{{ yuanFen(item.todayPerformanceFen) }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
