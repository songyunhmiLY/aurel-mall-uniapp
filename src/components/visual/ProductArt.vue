<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ tone?: string; size?: 'tile' | 'md' | 'sm' | 'hero' }>(), {
  tone: 'slate',
  size: 'tile',
})

/** 8 种色调的静态插画 PNG（scripts/gen-icons.mjs 生成）。 */
const TONES = [
  'olive',
  'slate',
  'linen',
  'sand',
  'forest',
  'terracotta',
  'navy',
  'stone',
] as const

const tone = computed(() => (TONES.includes(props.tone as (typeof TONES)[number]) ? props.tone : 'slate'))
const cls = computed(() => (props.size === 'tile' || props.size === 'hero' ? 'art' : `art art-${props.size}`))
</script>

<template>
  <view :class="cls">
    <image class="art__img" :src="`/static/icons/product-${tone}.png`" />
  </view>
</template>

<style scoped>
.art__img {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
