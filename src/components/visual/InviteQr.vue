<script setup lang="ts">
import { computed } from 'vue'
import { isInviteCode } from '@/invite/code'
import { inviteQrText } from '@/invite/entry'
import { qrMatrix } from '@/invite/qr-matrix'

const props = defineProps<{ code: string }>()

const payload = computed(() => (isInviteCode(props.code) ? inviteQrText(props.code) : ''))
const matrix = computed(() => qrMatrix(payload.value))

/** 原生 view 网格绘制（真机不支持 svg/data-URI image）。含 2 模块静区。 */
const QUIET = 2
const totalSize = computed(() => (matrix.value ? matrix.value.size + QUIET * 2 : 0))
const cells = computed(() => {
  const current = matrix.value
  if (!current) return []
  const list: boolean[] = []
  for (let y = 0; y < current.size + QUIET * 2; y += 1) {
    for (let x = 0; x < current.size + QUIET * 2; x += 1) {
      const mx = x - QUIET
      const my = y - QUIET
      const inside = mx >= 0 && my >= 0 && mx < current.size && my < current.size
      list.push(inside && current.dark(mx, my))
    }
  }
  return list
})

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${totalSize.value}, 1fr)`,
  gridTemplateRows: `repeat(${totalSize.value}, 1fr)`,
}))
</script>

<template>
  <view v-if="cells.length" class="qr-box">
    <view class="qr-grid" :style="gridStyle">
      <view v-for="(dark, index) in cells" :key="index" class="qr-cell" :class="{ 'is-dark': dark }" />
    </view>
  </view>
</template>

<style scoped>
/* padding-top 撑正方形，兼容不支持 aspect-ratio 的旧内核。 */
.qr-box {
  position: relative;
  width: 100%;
  padding-top: 100%;
  background: #fff;
}

.qr-grid {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: grid;
  background: #fff;
}

.qr-cell.is-dark {
  background: #161a1f;
}
</style>
