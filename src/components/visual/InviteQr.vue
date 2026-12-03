<script setup lang="ts">
import { computed } from 'vue'
import SvgIcon from '@/components/common/SvgIcon.vue'
import { isInviteCode } from '@/invite/code'
import { inviteQrText } from '@/invite/entry'
import { qrMatrix } from '@/invite/qr-matrix'

const props = defineProps<{ code: string }>()

const payload = computed(() => (isInviteCode(props.code) ? inviteQrText(props.code) : ''))
const matrix = computed(() => qrMatrix(payload.value))

/** 小程序模板不支持 <svg>，按矩阵拼标记走 SvgIcon（data URI）。 */
const svg = computed(() => {
  const current = matrix.value
  if (!current) return ''
  const rects: string[] = ['<rect width="100%" height="100%" fill="#ffffff"/>']
  for (let y = 0; y < current.size; y += 1) {
    for (let x = 0; x < current.size; x += 1) {
      if (current.dark(x, y)) {
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="#161A1F"/>`)
      }
    }
  }
  return `<svg viewBox="0 0 ${current.size} ${current.size}">${rects.join('')}</svg>`
})
</script>

<template>
  <SvgIcon v-if="svg" :svg="svg" width="100%" height="100%" />
</template>
