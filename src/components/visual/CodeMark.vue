<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ value: string; mode?: 'qr' | 'barcode' }>(), {
  mode: 'qr',
})

function hash(seed: string, index: number): number {
  let value = 2166136261
  const text = seed || 'KANGLINK'
  for (let step = 0; step <= index; step += 1) {
    value ^= text.charCodeAt(step % text.length)
    value = Math.imul(value, 16777619)
  }
  return value >>> 0
}

const qrCells = computed(() => {
  const size = 21
  const cells: { x: number; y: number }[] = []
  const finder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y += 1) {
      for (let x = 0; x < 7; x += 1) {
        const edge = x === 0 || y === 0 || x === 6 || y === 6
        const core = x >= 2 && x <= 4 && y >= 2 && y <= 4
        if (edge || core) cells.push({ x: ox + x, y: oy + y })
      }
    }
  }
  finder(0, 0)
  finder(size - 7, 0)
  finder(0, size - 7)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const inFinder = (x < 8 && y < 8) || (x > size - 9 && y < 8) || (x < 8 && y > size - 9)
      if (inFinder) continue
      if (hash(props.value, x + y * size) % 3 !== 0) cells.push({ x, y })
    }
  }
  return cells
})

const bars = computed(() => {
  const widths: number[] = []
  const seed = props.value || 'KANGLINK'
  for (let index = 0; index < 48; index += 1) {
    widths.push((hash(seed, index) % 3) + 1)
  }
  return widths
})

/** 原生 view 绘制（真机不支持 svg/data-URI image）。 */
const qrGrid = computed(() => {
  const dark = new Set(qrCells.value.map((cell) => `${cell.x},${cell.y}`))
  const list: boolean[] = []
  for (let y = 0; y < 21; y += 1) {
    for (let x = 0; x < 21; x += 1) {
      list.push(dark.has(`${x},${y}`))
    }
  }
  return list
})

const qrGridStyle = computed(() => ({
  gridTemplateColumns: 'repeat(21, 1fr)',
  gridTemplateRows: 'repeat(21, 1fr)',
}))
</script>

<template>
  <!-- 条码：等比拉伸的竖条序列，白底黑条。 -->
  <view v-if="mode === 'barcode'" class="barcode">
    <template v-for="(width, index) in bars" :key="index">
      <view class="barcode__bar" :style="{ flex: `${width} 0 0` }" />
      <view v-if="index < bars.length - 1" class="barcode__gap" :style="{ flex: '1 0 0' }" />
    </template>
  </view>
  <!-- 伪二维码：21×21 网格。 -->
  <view v-else class="qr-box">
    <view class="qr-grid" :style="qrGridStyle">
      <view v-for="(dark, index) in qrGrid" :key="index" class="qr-cell" :class="{ 'is-dark': dark }" />
    </view>
  </view>
</template>

<style scoped>
.barcode {
  width: 100%;
  height: 48px;
  display: flex;
  flex-direction: row;
  background: #fff;
}

.barcode__bar {
  height: 100%;
  background: #161a1f;
}

.barcode__gap {
  height: 100%;
}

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
