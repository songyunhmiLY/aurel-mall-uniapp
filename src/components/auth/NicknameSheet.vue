<script setup lang="ts">
import { computed, ref, watch } from 'vue'

/**
 * 昵称选择弹层（必选，不能为空）。
 *
 * 微信在 2022 年后已废弃 getUserProfile（只会返回匿名“微信用户”），
 * 官方推荐的合规做法是「头像昵称填写能力」：input type=nickname，
 * 键盘上方会出现「使用微信昵称」一键填入条。这里把它装进底部弹层，
 * 确认按钮在昵称为空时不可用，保证不带空昵称进入登录。
 *
 * 弹层配色与登录页（ink 深色）一致：深色面板 + 深色输入框 + 浅色文字。
 */
const props = defineProps<{
  visible: boolean
  initial?: string
}>()

const emit = defineEmits<{
  close: []
  confirm: [nickname: string]
}>()

const draft = ref('')
const inputFocus = ref(false)

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      draft.value = props.initial ?? ''
      inputFocus.value = true
    } else {
      inputFocus.value = false
    }
  },
)

const ready = computed(() => draft.value.trim().length > 0)

function onConfirm() {
  const nickname = draft.value.trim()
  if (!nickname) {
    uni.showToast({ title: '昵称不能为空', icon: 'none' })
    return
  }
  emit('confirm', nickname)
}

function onClose() {
  emit('close')
}
</script>

<template>
  <view v-if="visible" class="ns-overlay" @touchmove.stop.prevent="() => {}">
    <view class="ns-mask" @click="onClose" />
    <view class="ns-sheet">
      <view class="ns-handle" />
      <text class="ns-title">设置昵称</text>
      <text class="ns-sub">点击键盘上方的「使用微信昵称」可一键填入，也可以自己输入。</text>
      <input
        v-model="draft"
        class="auth-input ns-input"
        type="nickname"
        maxlength="32"
        placeholder="请输入昵称"
        placeholder-style="color: #8a9197"
        :focus="inputFocus"
        confirm-type="done"
        @confirm="onConfirm"
      />
      <view
        class="btn btn-gold btn-block hit ns-confirm"
        :class="{ disabled: !ready }"
        @click="onConfirm"
        >确定</view
      >
    </view>
  </view>
</template>

<style scoped>
.ns-overlay {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 999;
}

.ns-mask {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.55);
}

.ns-sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--ink-2);
  border-radius: 20px 20px 0 0;
  padding: 12px 20px 28px;
  display: flex;
  flex-direction: column;
}

.ns-handle {
  width: 36px;
  height: 4px;
  background: #3a4554;
  border-radius: 2px;
  margin: 4px auto 16px;
}

.ns-title {
  font-size: 16px;
  font-weight: 600;
  color: #f3f6f7;
}

.ns-sub {
  font-size: 12px;
  color: #8a9197;
  margin-top: 6px;
  line-height: 1.6;
}

.ns-input {
  margin-top: 12px;
}

.ns-confirm {
  margin-top: 16px;
}
</style>
