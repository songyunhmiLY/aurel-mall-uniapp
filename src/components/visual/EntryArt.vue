<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ kind: 'welfare' | 'cofounder' | 'startup'; imageUrl?: string | null }>()

/** 三种专区插画的静态 PNG（scripts/gen-icons.mjs 生成）。 */
const ART_BY_KIND: Record<string, string> = {
  welfare: '/static/icons/entry-welfare.png',
  cofounder: '/static/icons/entry-cofounder.png',
  startup: '/static/icons/entry-startup.png',
}

const artSrc = computed(() => ART_BY_KIND[props.kind] ?? ART_BY_KIND.startup)
</script>

<template>
  <view class="ec-art">
    <image v-if="imageUrl" class="ec-photo" :src="imageUrl" mode="aspectFill" />
    <image v-else class="ec-art__img" :src="artSrc" />
  </view>
</template>

<style scoped>
.ec-art__img {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
