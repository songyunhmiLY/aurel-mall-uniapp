<script setup lang="ts">
import SvgIcon from '@/components/common/SvgIcon.vue'

defineProps<{ kind: 'welfare' | 'cofounder' | 'startup'; imageUrl?: string | null }>()

/** 小程序模板不支持 <svg>，三种专区插画改为固定标记走 SvgIcon（data URI）。 */
const WELFARE_SVG =
  '<svg viewBox="0 0 216 216"><rect width="216" height="216" fill="#1E252C"/><circle cx="108" cy="104" r="52" fill="none" stroke="#5E8F8A" stroke-width="1.4"/><circle cx="108" cy="104" r="22" fill="#5E8F8A" opacity="0.9"/><circle cx="108" cy="104" r="8" fill="#C5D9D6"/></svg>'

const COFOUNDER_SVG =
  '<svg viewBox="0 0 216 216"><rect width="216" height="216" fill="#161A1F"/><polygon points="108,46 150,72 150,124 108,150 66,124 66,72" fill="none" stroke="#C5D9D6" stroke-width="1.3"/><circle cx="108" cy="98" r="16" fill="#5E8F8A" opacity="0.9"/><circle cx="84" cy="114" r="8" fill="#C5D9D6" opacity="0.8"/><circle cx="132" cy="114" r="8" fill="#C5D9D6" opacity="0.8"/><line x1="96" y1="106" x2="84" y2="114" stroke="#C5D9D6" stroke-width="1.2"/><line x1="120" y1="106" x2="132" y2="114" stroke="#C5D9D6" stroke-width="1.2"/></svg>'

const STARTUP_SVG =
  '<svg viewBox="0 0 216 216"><rect width="216" height="216" fill="#1C3332"/><rect x="86" y="48" width="44" height="16" rx="3" fill="#C5D9D6" opacity="0.8"/><path d="M94 64h28v10l8 8v78c0 12-8 20-22 20s-22-8-22-20V82l8-8V64z" fill="#5E8F8A"/><path d="M102 110h28v24H102z" fill="#C5D9D6" opacity="0.7"/></svg>'
</script>

<template>
  <view class="ec-art">
    <image v-if="imageUrl" class="ec-photo" :src="imageUrl" mode="aspectFill" />
    <SvgIcon
      v-else
      :svg="kind === 'welfare' ? WELFARE_SVG : kind === 'cofounder' ? COFOUNDER_SVG : STARTUP_SVG"
      width="100%"
      height="100%"
    />
  </view>
</template>
