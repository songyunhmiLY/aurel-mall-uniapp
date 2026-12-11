<script setup lang="ts">
import { computed, ref, watch } from 'vue'

/**
 * 昵称填写弹层：登录后可跳过，或「我的」页随时修改。
 *
 * 微信在 2022 年后已废弃 getUserProfile（只会返回匿名“微信用户”），
 * 官方推荐的合规做法是「头像昵称填写能力」：input type=nickname，
 * 键盘上方会出现「使用微信昵称」一键填入条。
 *
 * useWechatNickname=true（默认）用微信 nickname 能力：登录后补全昵称场景，
 * 该场景在正常页面流里能正常聚焦弹键盘。useWechatNickname=false 用普通
 * 文本输入：「我的」页在半屏弹层里修改昵称，微信原生 nickname 输入在自定义
 * 弹层里会点不动、不弹键盘，故改为用户自行输入。
 *
 * 不使用受控 focus：微信原生 nickname 输入与 v-model + focus 冲突会导致
 * 键盘反复弹起，这里只负责回填草稿，聚焦交给用户点击输入框触发。
 *
 * 弹层配色与登录页（ink 深色）一致：深色面板 + 深色输入框 + 浅色文字。
 */
const props = withDefaults(
  defineProps<{
    visible: boolean
    initial?: string
    /** true 时显示「稍后再说」，用于登录后补全可跳过的场景。 */
    skippable?: boolean
    subtitle?: string
    /** 是否用微信 nickname 一键填入能力；「我的」页修改昵称传 false。 */
    useWechatNickname?: boolean
  }>(),
  { useWechatNickname: true, initial: '', subtitle: '' },
)

const emit = defineEmits<{
  close: []
  confirm: [nickname: string]
}>()

const draft = ref('')

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      draft.value = props.initial ?? ''
    }
  },
)

const ready = computed(() => draft.value.trim().length > 0)
const defaultSubtitle = computed(() =>
  props.useWechatNickname
    ? '点击键盘上方的「使用微信昵称」可一键填入，也可以自己输入。'
    : '请输入昵称，方便显示；以后也能随时修改。',
)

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
      <text class="ns-sub">{{ subtitle || defaultSubtitle }}</text>
      <input
        v-model="draft"
        class="auth-input ns-input"
        :type="props.useWechatNickname ? 'nickname' : 'text'"
        maxlength="32"
        placeholder="请输入昵称"
        placeholder-style="color: #8a9197"
        confirm-type="done"
        @confirm="onConfirm"
      />
      <view
        class="btn btn-gold btn-block hit ns-confirm"
        :class="{ disabled: !ready }"
        @click="onConfirm"
        >确定</view
      >
      <text v-if="skippable" class="ns-skip hit" @click="onClose">稍后再说</text>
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

.ns-skip {
  display: block;
  margin-top: 14px;
  text-align: center;
  color: #8a9197;
  font-size: 13px;
}
</style>
