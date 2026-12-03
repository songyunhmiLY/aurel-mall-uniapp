<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ref } from 'vue'
import { postMiniLogin, postMiniPhone, postPasswordLogin } from '@/api/auth'
import { apiErrorMessage } from '@/api/http'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import { readPreviewSubject, switchPreviewSubject } from '@/auth/preview-entry'
import PreviewAccountLogin from '@/components/auth/PreviewAccountLogin.vue'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { captureInviteCode, captureLaunchInviteCode } from '@/invite/code'
import { openAfterLogin } from '@/invite/registration'
import { openPage, routes } from '@/navigation/routes'
import {
  isMpWeixin,
  readPhoneAuthCode,
  requestWechatLoginCode,
  type PhoneAuthEvent,
} from '@/platform/mp-weixin'
import { useUserStore } from '@/stores/user'

const user = useUserStore()
const pending = ref(false)
const errorText = ref('')
const rememberedSubject = ref(isMpWeixin ? '' : readPreviewSubject())
const loginAccount = ref('')
const loginPassword = ref('')

onLoad((query) => {
  captureInviteCode(query)
  captureLaunchInviteCode()
})

onShow(() => {
  errorText.value = user.authError
  if (!isMpWeixin) rememberedSubject.value = readPreviewSubject()
})

function showPreviewError(message: string) {
  errorText.value = message
}

async function onWechatLogin() {
  if (pending.value) return
  pending.value = true
  errorText.value = ''
  try {
    const code = await requestWechatLoginCode()
    const session = await postMiniLogin({ code })
    acceptSession(session)
    uni.showToast({ title: '登录成功', icon: 'none' })
    openAfterLogin()
  } catch (error) {
    errorText.value = noteAuthFailure(error, '微信登录未完成')
  } finally {
    pending.value = false
  }
}

async function onGetPhoneNumber(event: PhoneAuthEvent) {
  const code = readPhoneAuthCode(event)
  if (!code) {
    uni.showToast({ title: '未取得手机号', icon: 'none' })
    return
  }
  if (!user.token) {
    uni.showToast({ title: '请先完成微信登录', icon: 'none' })
    return
  }
  try {
    await postMiniPhone({ code })
    uni.showToast({ title: '手机号已提交', icon: 'none' })
  } catch (error) {
    uni.showToast({ title: apiErrorMessage(error, '手机号未提交'), icon: 'none' })
  }
}

async function enterPreview(subject: string) {
  if (pending.value) return
  pending.value = true
  errorText.value = ''
  try {
    await switchPreviewSubject(subject)
    openAfterLogin()
  } catch (error) {
    errorText.value = apiErrorMessage(error, '预览会话未建立')
  } finally {
    pending.value = false
  }
}

/** 后台创建的空白用户走账号密码登录。 */
async function onPasswordLogin() {
  if (pending.value) return
  const account = loginAccount.value.trim()
  if (!account || !loginPassword.value) {
    errorText.value = '请输入账号和密码'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    const session = await postPasswordLogin({ account, password: loginPassword.value })
    acceptSession(session)
    uni.showToast({ title: '登录成功', icon: 'none' })
    openAfterLogin()
  } catch (error) {
    errorText.value = apiErrorMessage(error, '账号或密码不正确')
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AppFrame title="登录" ink guest-ok :back="false">
    <view v-if="isMpWeixin" class="auth-page">
      <text class="auth-brand">KANGLINK</text>
      <text class="auth-title">欢迎回来</text>
      <text class="auth-sub">使用微信登录后继续。手机号不是登录账号，可以稍后再绑定。</text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>
      <button class="btn btn-gold btn-block" :disabled="pending" @click="onWechatLogin">
        微信登录
      </button>
      <button
        class="btn btn-ghost btn-block mt-12"
        open-type="getPhoneNumber"
        @getphonenumber="onGetPhoneNumber"
      >
        绑定手机号
      </button>
      <view class="auth-switch">
        登录之后再
        <text class="auth-link hit" @click="openPage(routes.register)">填写邀请码</text>
      </view>
    </view>
    <view v-else class="auth-page">
      <text class="auth-brand">KANGLINK</text>
      <text class="auth-title">预览会话</text>
      <text class="auth-sub">这是 H5 开发预览，用来申请测试用户。不是微信登录。</text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>
      <PreviewAccountLogin
        :pending="pending"
        :remembered="rememberedSubject"
        @enter="enterPreview"
        @error="showPreviewError"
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
      <view class="auth-switch">
        登录之后再
        <text class="auth-link hit" @click="openPage(routes.register)">填写邀请码</text>
      </view>
    </view>
  </AppFrame>
</template>
