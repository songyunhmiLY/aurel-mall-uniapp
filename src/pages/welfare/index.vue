<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { fetchWelfareEntry, fetchWelfareStatus, signupWelfare } from '@/api/welfare'
import { sessionErrorMessage } from '@/auth/account-session'
import { ensureLogin } from '@/auth/require-login'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { fitRichImages } from '@/demo/rich-html'
import { useUserStore } from '@/stores/user'
import type { WelfareEntry, WelfareStatus } from '@/types/welfare'

const user = useUserStore()
const entry = ref<WelfareEntry | null>(null)
const status = ref<WelfareStatus | null>(null)
const loaded = ref(false)
const pending = ref(false)
const errorText = ref('')
let requestId = 0

const canSign = computed(() => Boolean(user.token && status.value?.eligible && !status.value.signedUpToday))
const buttonText = computed(() => {
  if (status.value?.signedUpToday) return '今日已报名'
  return pending.value ? '报名中…' : '立即报名'
})
const hint = computed(() => {
  if (errorText.value) return ''
  const current = status.value
  if (!current) return ''
  if (current.signedUpToday) return '今日已报名，等待次日结算。'
  if (!current.eligible) return '您暂不具备福利报名资格，暂时无法报名。'
  return pending.value ? '正在提交报名，请稍候。' : '点击按钮即可完成今日报名。'
})

/** 入口文案是富文本，插图统一注入内联 max-width，避免小程序溢出。 */
const richCopy = computed(() => fitRichImages(entry.value?.copy ?? ''))

onShow(() => {
  void load()
})

async function load() {
  const id = ++requestId
  errorText.value = ''
  try {
    // 入口文案是公开的，游客也能看；报名资格需要登录后才读取。
    const nextEntry = await fetchWelfareEntry().catch(() => null)
    if (id !== requestId) return
    if (nextEntry) entry.value = nextEntry
    if (!user.token) {
      // 游客按不具备资格展示，不跳登录；后端报名接口仍要求登录。
      status.value = { eligible: false, signedUpToday: false }
      loaded.value = true
      return
    }
    const nextStatus = await fetchWelfareStatus()
    if (id !== requestId) return
    status.value = nextStatus
  } catch (error) {
    if (id !== requestId) return
    status.value = null
    errorText.value = sessionErrorMessage(error, '福利专场加载失败')
  } finally {
    if (id === requestId) loaded.value = true
  }
}

async function sign() {
  // 报名是账户行为：游客先登录，登录后回跳本页继续。
  if (!user.token) {
    ensureLogin()
    return
  }
  const current = status.value
  if (pending.value || !current?.eligible || current.signedUpToday) return
  pending.value = true
  const id = ++requestId
  errorText.value = ''
  try {
    const next = await signupWelfare()
    if (id !== requestId) return
    status.value = next
    if (next.signedUpToday) uni.showToast({ title: '今日已报名', icon: 'none' })
  } catch (error) {
    if (id !== requestId) return
    const message = sessionErrorMessage(error, '报名未完成')
    if (message.includes('不具备')) {
      status.value = { eligible: false, signedUpToday: current.signedUpToday }
    } else {
      // 资格可能刚刚变化，提交失败后重新读取服务端状态。
      await fetchWelfareStatus()
        .then((next) => {
          if (id === requestId) status.value = next
        })
        .catch(() => undefined)
    }
    if (id !== requestId) return
    errorText.value = message
    uni.showToast({ title: message, icon: 'none' })
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AppFrame title="福利专场">
    <view class="welfare-hero welfare-hero--heading">
      <text class="home-kicker">WELFARE</text>
      <text class="hero-title">福利专场</text>
    </view>
    <view v-if="loaded && status" class="welfare-status">
      <view class="ws-row">
        <text>
          <text class="dot-mark" :class="status.eligible ? 'dot-ok' : 'dot-off'" />参与资格
        </text>
        <text class="fw-6">{{ status.eligible ? '已具备' : '不具备资格' }}</text>
      </view>
      <view class="ws-row">
        <text>
          <text class="dot-mark" :class="status.signedUpToday ? 'dot-gold' : 'dot-off'" />当天报名
        </text>
        <text class="fw-6">{{ status.signedUpToday ? '已报名' : '未报名' }}</text>
      </view>
    </view>
    <view v-if="loaded && status" class="pad welfare-action">
      <button
        class="btn btn-gold btn-block welfare-signup"
        :class="!canSign ? 'is-disabled' : ''"
        :disabled="!canSign || pending"
        @click="sign"
      >{{ buttonText }}</button>
      <text v-if="hint" class="hint center mt-12">{{ hint }}</text>
    </view>
    <image
      v-if="entry?.published && entry.imageUrl"
      class="welfare-cover"
      :src="entry.imageUrl"
      mode="aspectFill"
    />
    <!-- 入口文案是富文本 HTML，后端写入时已做白名单净化；按配置原文展示。 -->
    <view v-if="entry?.published && entry.copy" class="welfare-entry-content">
      <view class="welfare-copy"><rich-text :nodes="richCopy" /></view>
    </view>
    <view v-if="errorText" class="pad">
      <view class="notice">{{ errorText }}</view>
    </view>
    <view v-if="!loaded" class="empty">
      <view class="empty__title">正在读取</view>
    </view>
  </AppFrame>
</template>
