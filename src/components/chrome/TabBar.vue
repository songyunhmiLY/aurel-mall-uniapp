<script setup lang="ts">
import { openPage, routes, type TabKey } from '@/navigation/routes'

defineProps<{ current: TabKey }>()

const items: { key: TabKey; label: string; url: string }[] = [
  { key: 'home', label: '首页', url: routes.home },
  { key: 'mall', label: '商城', url: routes.mall },
  { key: 'wallet', label: '钱包', url: routes.wallet },
  { key: 'mine', label: '我的', url: routes.mine },
]
</script>

<template>
  <view class="tabbar">
    <view
      v-for="item in items"
      :key="item.key"
      class="tabbar__item hit"
      :class="{ 'is-active': item.key === current }"
      @click="openPage(item.url)"
    >
      <view class="tabbar__ico">
        <image
          class="tabbar__img"
          :src="`/static/icons/tab-${item.key}-${item.key === current ? 'a' : 'm'}.png`"
        />
      </view>
      <text>{{ item.label }}</text>
    </view>
  </view>
</template>

<style scoped>
.tabbar__img {
  width: 24px;
  height: 24px;
  display: block;
}
</style>
