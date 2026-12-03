<script setup lang="ts">
/**
 * 小程序模板不支持 <svg> 标签，真机 JSCore 也不支持 Intl。
 * 本组件把 SVG 标记转成 data URI 交给 <image> 渲染（微信 image 支持 SVG）。
 * H5 端同样走 data URI，两端表现一致。
 */
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    /** 完整的 <svg>…</svg> 标记，内部可用 currentColor 占位。 */
    svg: string
    /** 替换标记里的 currentColor；不传则原样保留。 */
    color?: string
    /** 显示宽度，如 '24px' / '20' / '100%'。 */
    width?: string
    /** 显示高度。 */
    height?: string
  }>(),
  { color: '', width: '', height: '' },
)

const src = computed(() => {
  const body = props.color
    ? props.svg.split('currentColor').join(props.color)
    : props.svg
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(body)}`
})

const sizeStyle = computed(() => {
  const style: Record<string, string> = {}
  if (props.width) style.width = props.width
  if (props.height) style.height = props.height
  return style
})
</script>

<template>
  <image class="svg-icon" :src="src" :style="sizeStyle" />
</template>

<style scoped>
.svg-icon {
  display: block;
}
</style>
