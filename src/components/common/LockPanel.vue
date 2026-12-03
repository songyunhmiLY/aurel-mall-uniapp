<script setup lang="ts">
import SvgIcon from '@/components/common/SvgIcon.vue'

defineProps<{ title: string; text: string; action: string }>()
const emit = defineEmits<{ action: [] }>()

/** lock-mark 圆底是 --ink，锁图标用 --gold（#5e8f8a）。 */
const LOCK_SVG =
  '<svg viewBox="0 0 24 24" fill="none"><rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
</script>

<template>
  <view class="lock-page">
    <view class="lock-mark">
      <SvgIcon :svg="LOCK_SVG" color="#5e8f8a" width="28px" height="28px" />
    </view>
    <view class="lock-title">{{ title }}</view>
    <view class="lock-text">{{ text }}</view>
    <view class="btn btn-primary btn-block hit" @click="emit('action')">{{ action }}</view>
  </view>
</template>
