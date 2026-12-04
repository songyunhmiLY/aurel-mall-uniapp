<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ref } from 'vue'
import { postMiniLoginWithPhone, postPasswordLogin } from '@/api/auth'
import { apiErrorMessage } from '@/api/http'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import { readPreviewSubject, switchPreviewSubject } from '@/auth/preview-entry'
import PreviewAccountLogin from '@/components/auth/PreviewAccountLogin.vue'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { captureInviteCode, captureLaunchInviteCode, readPendingInviteCode } from '@/invite/code'
import { openAfterLogin } from '@/invite/registration'
import { openPage, routes } from '@/navigation/routes'
import { isMpWeixin, readPhoneAuthCode, requestWechatLoginCode, type PhoneAuthEvent } from '@/platform/mp-weixin'
import { useUserStore } from '@/stores/user'

const user = useUserStore()
const pending = ref(false)
const errorText = ref('')
const rememberedSubject = ref(isMpWeixin ? '' : readPreviewSubject())
const loginAccount = ref('')
const loginPassword = ref('')
/** 昵称快速填入（input type=nickname 由微信键盘提供「使用微信昵称」）。 */
const nicknameDraft = ref('')
/** 邀请码：新用户注册必填；扫码进入时自动带入。 */
const inviteDraft = ref('')

onLoad((query) => {
  captureInviteCode(query)
  captureLaunchInviteCode()
  inviteDraft.value = readPendingInviteCode()
  void prefillNickname()
})

onShow(() => {
  errorText.value = user.authError
  if (!isMpWeixin) rememberedSubject.value = readPreviewSubject()
})

/**
 * 尽力预填微信昵称：getUserProfile 需要点按触发且已废弃（通常返回匿名），
 * 失败就留空让用户用键盘上方的「使用微信昵称」一键填入。
 */
async function prefillNickname() {
  if (!isMpWeixin) return
  try {
    const profile = await new Promise<{ nickName?: string }>((resolve, reject) => {
      // #ifdef MP-WEIXIN
      uni.getUserProfile({
        desc: '用于展示用户昵称',
        success: (res) => resolve(res.userInfo as { nickName?: string }),
        fail: reject,
      })
      // #endif
      // #ifndef MP-WEIXIN
      reject(new Error('unsupported'))
      // #endif
    })
    if (profile.nickName) nicknameDraft.value = profile.nickName
  } catch {
    // 静默失败：保持输入框为空。
  }
}

function showPreviewError(message: string) {
  errorText.value = message
}

/**
 * 一键登录/注册：同一个按钮 open-type=getPhoneNumber，点按后微信弹出手机号授权面板，
 * 确认后这里拿到手机号 code，再取 wx.login code，一并提交后端完成登录/注册。
 * 未授权手机号无法进入应用。
 */
async function onOneTapLogin(event: PhoneAuthEvent) {
  if (pending.value) return
  const phoneCode = readPhoneAuthCode(event)
  if (!phoneCode) {
    errorText.value = '需要授权手机号才能登录，请重试并确认授权'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    const code = await requestWechatLoginCode()
    const nickname = nicknameDraft.value.trim()
    const invite = inviteDraft.value.trim()
    const session = await postMiniLoginWithPhone({
      code,
      phoneCode,
      ...(nickname ? { nickname } : {}),
      ...(invite ? { inviteCode: invite } : {}),
    })
    acceptSession(session)
    uni.showToast({ title: '登录成功', icon: 'none' })
    openAfterLogin()
  } catch (error) {
    errorText.value = noteAuthFailure(error, '登录未完成')
  } finally {
    pending.value = false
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
      <text class="auth-sub">微信一键登录并注册。新用户需填写邀请码，扫码进入会自动带上。</text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>
      <view class="field">
        <text class="field__label">邀请码</text>
        <input
          v-model="inviteDraft"
          class="auth-input"
          maxlength="6"
          type="number"
          placeholder="6 位数字邀请码（注册必填）"
        />
      </view>
      <view class="field">
        <text class="field__label">昵称</text>
        <input
          v-model="nicknameDraft"
          class="auth-input"
          type="nickname"
          maxlength="32"
          placeholder="点击可快速填入微信昵称"
        />
      </view>
      <button
        class="btn btn-gold btn-block"
        :disabled="pending"
        open-type="getPhoneNumber"
        @getphonenumber="onOneTapLogin"
      >
        {{ pending ? '登录中' : '微信一键登录' }}
      </button>
      <text class="hint">登录需要授权手机号，仅用于订单核对与客服联系；新用户注册必须填写邀请码。</text>
      <view class="auth-switch">
        扫码邀请进入？
        <text class="auth-link hit" @click="openPage(routes.register)">去注册页填写邀请码</text>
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
