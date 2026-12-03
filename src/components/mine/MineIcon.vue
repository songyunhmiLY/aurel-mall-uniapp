<script setup lang="ts">
import { computed } from 'vue'

/**
 * 「我的」页图标集，静态 PNG（小程序真机不支持 svg/data-URI image）。
 * color 映射到生成资源后缀：#c5d9d6→l、#1a1e23→ink、#3f6b67→d。
 */
const props = withDefaults(
  defineProps<{ name: string; color?: string; size?: number }>(),
  { color: '#1a1e23', size: 20 },
)

const VARIANT_BY_COLOR: Record<string, string> = {
  '#c5d9d6': 'l',
  '#1a1e23': 'ink',
  '#3f6b67': 'd',
}

/** gear 只生成了 l 变体；订单四个图标是 ink；其余是 d。 */
const DEFAULT_VARIANT: Record<string, string> = {
  gear: 'l',
  pay: 'ink',
  ship: 'ink',
  recv: 'ink',
  refund: 'ink',
}

const src = computed(() => {
  const variant = VARIANT_BY_COLOR[props.color] ?? DEFAULT_VARIANT[props.name] ?? 'd'
  return `/static/icons/mine-${props.name}-${variant}.png`
})
</script>

<template>
  <image class="mine-icon" :src="src" :style="{ width: `${size}px`, height: `${size}px` }" />
</template>

<style scoped>
.mine-icon {
  display: block;
}
</style>
