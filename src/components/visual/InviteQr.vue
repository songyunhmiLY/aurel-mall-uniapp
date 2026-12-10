<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { isInviteCode } from '@/invite/code'
import { inviteQrText } from '@/invite/entry'
import { qrMatrix } from '@/invite/qr-matrix'

const props = defineProps<{ code: string }>()

const payload = computed(() => (isInviteCode(props.code) ? inviteQrText(props.code) : ''))
const matrix = computed(() => qrMatrix(payload.value))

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

// #ifdef MP-WEIXIN
import { onMounted } from 'vue'
import { loadInviteQrFile } from '@/invite/mp-qr'

const mpSrc = ref('')
const mpLoading = ref(false)
const mpFailed = ref(false)

async function loadMp() {
  mpSrc.value = ''
  mpFailed.value = false
  if (!isInviteCode(props.code)) return
  mpLoading.value = true
  try {
    mpSrc.value = await loadInviteQrFile(props.code)
  } catch {
    mpFailed.value = true
  } finally {
    mpLoading.value = false
  }
}

onMounted(loadMp)
watch(() => props.code, loadMp)
// #endif
</script>

<template>
  <!-- #ifdef MP-WEIXIN -->
  <view v-if="mpSrc" class="qr-box">
    <image class="qr-image" :src="mpSrc" mode="aspectFit" />
  </view>
  <view v-else-if="mpLoading || mpFailed || !mpSrc" class="qr-box qr-placeholder">
    <text class="qr-placeholder-text">{{ mpFailed ? '二维码加载失败' : '二维码加载中' }}</text>
  </view>
  <!-- #endif -->
  <!-- #ifndef MP-WEIXIN -->
  <view v-if="cells.length" class="qr-box">
    <view class="qr-grid" :style="gridStyle">
      <view v-for="(dark, index) in cells" :key="index" class="qr-cell" :class="{ 'is-dark': dark }" />
    </view>
  </view>
  <!-- #endif -->
</template>

<style scoped>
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

.qr-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.qr-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
}

.qr-placeholder-text {
  position: absolute;
  font-size: 10px;
  color: #8a9197;
}
</style>
