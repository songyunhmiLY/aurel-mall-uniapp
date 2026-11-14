<script setup lang="ts">
/**
 * 通用加载骨架卡片。页面在拉数据时用它占位，
 * 替代「正在读取」这类文字态。Variant:
 *  - profile: 头像 + 两行（团队概览、邀请码这类）
 *  - metrics: 一行标题 + 大块数值区
 */
withDefaults(defineProps<{ variant?: 'profile' | 'metrics' }>(), { variant: 'profile' })
</script>

<template>
  <view v-if="variant === 'profile'" class="skeleton-card">
    <view class="skeleton-row">
      <view class="skeleton skeleton-avatar" />
      <view class="skeleton skeleton-line skeleton-line--short" />
    </view>
    <view class="skeleton skeleton-line" />
    <view class="skeleton skeleton-line skeleton-line--short" />
  </view>
  <view v-else class="skeleton-card">
    <view class="skeleton skeleton-line skeleton-line--short" />
    <view class="skeleton skeleton-block" />
    <view class="skeleton skeleton-line" />
  </view>
</template>
