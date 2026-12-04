<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ref } from 'vue'
import { postMiniLogin, postPasswordLogin, postProfile } from '@/api/auth'
import { apiErrorMessage } from '@/api/http'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import { readPreviewSubject, switchPreviewSubject } from '@/auth/preview-entry'
import PhoneBindButton from '@/components/auth/PhoneBindButton.vue'
import PreviewAccountLogin from '@/components/auth/PreviewAccountLogin.vue'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { captureInviteCode, captureLaunchInviteCode } from '@/invite/code'
import { openAfterLogin } from '@/invite/registration'
import { openPage, routes } from '@/navigation/routes'
import { isMpWeixin, requestWechatLoginCode } from '@/platform/mp-weixin'
import { useUserStore } from '@/stores/user'

const user = useUserStore()
const pending = ref(false)
const errorText = ref('')
const rememberedSubject = ref(isMpWeixin ? '' : readPreviewSubject())
const loginAccount = ref('')
const loginPassword = ref('')
/** 微信登录成功但没绑手机号：留在本页高亮引导绑定，用户可跳过。 */
const awaitingBind = ref(false)
/** 昵称快速填入（input type=nickname 由微信键盘提供「使用微信昵称」）。 */
const nicknameDraft = ref('')

onLoad((query) => {
  captureInviteCode(query)
  captureLaunchInviteCode()
})

onShow(() => {
  errorText.value = user.authError
  if (!isMpWeixin) rememberedSubject.value = readPreviewSubject()
  // 已登录但还没绑手机号：直接进入绑定引导态，避免重复点微信登录。
  if (isMpWeixin && user.token && !user.phone) awaitingBind.value = true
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
    if (session.user.phone) {
      uni.showToast({ title: '登录成功', icon: 'none' })
      openAfterLogin()
      return
    }
    // 微信不允许登录回调后自动弹出手机号授权面板（必须由用户点按触发），
    // 所以登录成功后停留在本页，把绑定按钮升级为高亮主按钮引导用户点一下。
    awaitingBind.value = true
    uni.showToast({ title: '登录成功，建议绑定手机号', icon: 'none' })
  } catch (error) {
    errorText.value = noteAuthFailure(error, '微信登录未完成')
  } finally {
    pending.value = false
  }
}

/** 有昵称草稿时顺手保存；失败只提示、不阻断进入应用。 */
async function saveNicknameIfAny(): Promise<void> {
  const nickname = nicknameDraft.value.trim()
  if (!nickname) return
  try {
    await postProfile({ nickname })
    user.nickname = nickname
    nicknameDraft.value = ''
  } catch {
    uni.showToast({ title: '昵称保存失败，可稍后在「我的」页修改', icon: 'none' })
  }
}

async function onBindSuccess(): Promise<void> {
  await saveNicknameIfAny()
  uni.showToast({ title: '登录成功', icon: 'none' })
  openAfterLogin()
}

async function onSkip(): Promise<void> {
  await saveNicknameIfAny()
  openAfterLogin()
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
      <text class="auth-title">{{ awaitingBind ? '最后一步' : '欢迎回来' }}</text>
      <text class="auth-sub">
        {{
          awaitingBind
            ? '微信登录已完成。点昵称栏可快速填入微信昵称，绑定手机号方便订单核对与客服联系，也可以跳过。'
            : '使用微信登录后继续。手机号不是登录账号，可以稍后再绑定。'
        }}
      </text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>
      <template v-if="!awaitingBind">
        <button class="btn btn-gold btn-block" :disabled="pending" @click="onWechatLogin">
          微信登录
        </button>
        <PhoneBindButton variant="block" class="mt-12" />
      </template>
      <template v-else>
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
        <PhoneBindButton variant="block" @bound="onBindSuccess" />
        <view class="auth-switch">
          <text class="auth-link hit" @click="onSkip">{{ nicknameDraft.trim() ? '不绑手机号，继续' : '跳过，稍后再绑' }}</text>
        </view>
      </template>
      <view v-if="!awaitingBind" class="auth-switch">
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
