<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ref, watch } from 'vue'
import { postMiniRegister, postPasswordLogin } from '@/api/auth'
import { apiErrorMessage } from '@/api/http'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import { readPreviewSubject, switchPreviewSubject } from '@/auth/preview-entry'
import PreviewAccountLogin from '@/components/auth/PreviewAccountLogin.vue'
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
const loginError = ref('')
const loginAccount = ref('')
const loginPassword = ref('')
const rememberedSubject = ref(isMpWeixin ? '' : readPreviewSubject())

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
  if (!isMpWeixin) rememberedSubject.value = readPreviewSubject()
  void afterPreviewSession()
})

function showLoginError(message: string) {
  loginError.value = message
}

watch(
  () => user.userId,
  (userId) => {
    if (userId && !isMpWeixin) void afterPreviewSession()
  },
)

/** H5 预览流：登录成功后自动提交扫码带入的邀请码。小程序走两阶段注册，不经过这里。 */
async function afterPreviewSession() {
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

/** H5 预览（开发用）：登录会话 + 邀请码提交。 */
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

async function enterPreview(subject: string) {
  if (pending.value) return
  pending.value = true
  loginError.value = ''
  try {
    await switchPreviewSubject(subject)
    pending.value = false
    await afterPreviewSession()
  } catch (error) {
    loginError.value = apiErrorMessage(error, '预览会话未建立')
    pending.value = false
  }
}

/** H5 后台创建的空白用户走账号密码登录，登录后再提交邀请码。 */
async function onPasswordLogin() {
  if (pending.value) return
  const account = loginAccount.value.trim()
  if (!account || !loginPassword.value) {
    loginError.value = '请输入账号和密码'
    return
  }
  pending.value = true
  loginError.value = ''
  try {
    const session = await postPasswordLogin({ account, password: loginPassword.value })
    acceptSession(session)
    pending.value = false
    await submitInvite()
  } catch (error) {
    loginError.value = apiErrorMessage(error, '账号或密码不正确')
    pending.value = false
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
      <view v-if="loginError" class="notice">{{ loginError }}</view>
      <view v-if="errorText" class="notice">{{ errorText }}</view>
      <template v-if="!user.token">
        <PreviewAccountLogin
          :pending="pending"
          :remembered="rememberedSubject"
          @enter="enterPreview"
          @error="showLoginError"
        />
        <view class="auth-divider">账号密码登录（后台创建的用户）</view>
        <view class="field">
          <text class="field__label">账号</text>
          <input
            v-model="loginAccount"
            class="auth-input"
            maxlength="64"
            type="text"
            placeholder="后台创建用户时生成的账号"
          />
        </view>
        <view class="field">
          <text class="field__label">密码</text>
          <input
            v-model="loginPassword"
            class="auth-input"
            password
            maxlength="64"
            placeholder="密码"
            @confirm="onPasswordLogin"
          />
        </view>
        <view class="btn btn-gold btn-block hit" :class="{ disabled: pending }" @click="onPasswordLogin">
          登录
        </view>
      </template>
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
    </view>
  </AppFrame>
</template>
