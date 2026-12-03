<script setup lang="ts">
defineProps<{ title: string; text: string; action: string }>()
const emit = defineEmits<{ action: [] }>()
</script>

<template>
  <view class="lock-page">
    <view class="lock-mark">
      <image class="lock-img" src="/static/icons/lock-a.png" />
    </view>
    <view class="lock-title">{{ title }}</view>
    <view class="lock-text">{{ text }}</view>
    <view class="btn btn-primary btn-block hit" @click="emit('action')">{{ action }}</view>
  </view>
</template>

<style scoped>
.lock-img {
  width: 28px;
  height: 28px;
  display: block;
}
</style>
