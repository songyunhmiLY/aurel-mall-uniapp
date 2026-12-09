<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ref, watch } from 'vue'
import { postMiniRegister } from '@/api/auth'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import {
  captureInviteCode,
  captureLaunchInviteCode,
  hasInviterBound,
  isInviteCode,
  markInviterBound,
  readPendingInviteCode,
} from '@/invite/code'
import { submitInviteRegistration } from '@/invite/registration'
import { openPage, resetTo, routes } from '@/navigation/routes'
import { isMpWeixin } from '@/platform/mp-weixin'
import { useUserStore } from '@/stores/user'

const user = useUserStore()
/** 阶段一（微信授权登录）签发的注册凭证；没有它说明还没登录。 */
const ticket = ref('')
/** 阶段一已授权的手机号（打码）与昵称，仅用于展示确认。 */
const phoneMasked = ref('')
const stageNickname = ref('')
const inviteCode = ref('')
const pending = ref(false)
const attempted = ref('')
const errorText = ref('')

onLoad((query) => {
  const attached = captureInviteCode(query) || captureLaunchInviteCode()
  inviteCode.value = attached || readPendingInviteCode()
  const params = (query ?? {}) as Record<string, string | undefined>
  if (typeof params.ticket === 'string' && params.ticket.length > 0) {
    ticket.value = params.ticket
  }
  if (typeof params.phone === 'string') {
    phoneMasked.value = params.phone
  }
  if (typeof params.nickname === 'string' && params.nickname.length > 0) {
    stageNickname.value = params.nickname
  }
})

onShow(() => {
  if (!isMpWeixin) void afterLoginSession()
})

watch(
  () => user.userId,
  (userId) => {
    if (userId && !isMpWeixin) void afterLoginSession()
  },
)

/** H5 登录成功后自动提交扫码带入的邀请码。小程序走两阶段注册，不经过这里。 */
async function afterLoginSession() {
  if (isMpWeixin) return
  if (!user.token || !user.userId || pending.value) return
  if (user.member || hasInviterBound(user.userId)) {
    resetTo(routes.home)
    return
  }
  const code = inviteCode.value.trim()
  if (!isInviteCode(code) || attempted.value === code) return
  attempted.value = code
  await submitInvite()
}

/** 两阶段的第二阶段：凭证 + 邀请码完成注册。 */
async function submitRegister() {
  if (pending.value) return
  errorText.value = ''
  const code = inviteCode.value.trim()
  if (!isInviteCode(code)) {
    errorText.value = '请填写 6 位数字邀请码'
    return
  }
  pending.value = true
  try {
    const session = await postMiniRegister({ registerTicket: ticket.value, inviteCode: code })
    acceptSession(session)
    markInviterBound(session.user.id)
    uni.showToast({ title: '注册成功', icon: 'none' })
    resetTo(routes.home)
  } catch (error) {
    errorText.value = noteAuthFailure(error, '注册未完成')
  } finally {
    pending.value = false
  }
}

/** H5 登录会话 + 邀请码提交。 */
async function submitInvite() {
  if (pending.value) return
  errorText.value = ''
  if (!user.token) {
    errorText.value = '请先登录。登录不会提交邀请码。'
    return
  }
  pending.value = true
  const outcome = await submitInviteRegistration(inviteCode.value)
  pending.value = false
  if (outcome.ok) {
    uni.showToast({ title: '邀请码已提交', icon: 'none' })
    resetTo(routes.home)
    return
  }
  errorText.value = outcome.message
  if (outcome.alreadyBound) {
    uni.showToast({ title: outcome.message, icon: 'none' })
    resetTo(routes.home)
  }
}

function goLogin() {
  openPage(routes.login)
}
</script>

<template>
  <AppFrame title="完成注册" ink guest-ok>
    <view v-if="isMpWeixin" class="auth-page">
      <text class="auth-brand">KANGLINK</text>
      <text class="auth-title">完成注册</text>
      <template v-if="ticket">
        <text class="auth-sub">
          微信授权已完成{{ stageNickname ? `，昵称「${stageNickname}」` : '' }}{{
            phoneMasked ? `，手机号 ${phoneMasked}` : ''
          }}。填写邀请人的邀请码完成注册，所有用户都由邀请产生。
        </text>
        <view v-if="errorText" class="notice">{{ errorText }}</view>
        <view class="field">
          <text class="field__label">邀请码</text>
          <input
            v-model="inviteCode"
            class="auth-input"
            maxlength="6"
            type="number"
            placeholder="6 位数字邀请码（必填）"
          />
        </view>
        <view
          class="btn btn-gold btn-block hit"
          :class="{ disabled: pending }"
          @click="submitRegister"
        >
          {{ pending ? '注册中' : '完成注册' }}
        </view>
        <text class="hint">
          邀请码来自邀请人的分享或二维码。注册会同时建立你的邀请关系，注册成功后自动进入应用。
        </text>
      </template>
      <template v-else>
        <text class="auth-sub">
          还没有登录凭证。请先回到登录页完成微信授权（昵称 + 手机号）；新用户授权后会自动进入本页填写邀请码。
        </text>
        <view v-if="errorText" class="notice">{{ errorText }}</view>
        <view class="btn btn-gold btn-block hit" @click="goLogin">去登录</view>
      </template>
    </view>
    <view v-else class="auth-page">
      <text class="auth-brand">KANGLINK</text>
      <text class="auth-title">注册</text>
      <text class="auth-sub">
        先登录，再提交邀请码。登录接口不接收邀请码，也不会自动绑定根账户。邀请码来自扫码，也可以自己填写。未成功绑定前，注册不算完成。
      </text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>
      <template v-if="!user.token">
        <text class="hint">请先使用手机号和短信验证码登录，新用户会在登录页直接完成注册。</text>
        <view class="btn btn-gold btn-block hit" @click="goLogin">去登录</view>
      </template>
      <template v-else>
      <view class="field">
        <text class="field__label">邀请码</text>
        <input
          v-model="inviteCode"
          class="auth-input"
          maxlength="6"
          type="text"
          placeholder="6 位数字"
        />
      </view>
      <text class="hint"
        >扫码打开时会带上对方的邀请码。没有扫码就留空并提交，会提示邀请码不正确。</text
      >
      <view class="btn btn-gold btn-block hit" @click="submitInvite">{{
        pending ? '提交中' : '完成注册'
      }}</view>
      </template>
    </view>
  </AppFrame>
</template>
