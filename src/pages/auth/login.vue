<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { postMiniLoginWithPhone, postPasswordLogin } from '@/api/auth'
import { apiErrorMessage } from '@/api/http'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import { readPreviewSubject, switchPreviewSubject } from '@/auth/preview-entry'
import PreviewAccountLogin from '@/components/auth/PreviewAccountLogin.vue'
import NicknameSheet from '@/components/auth/NicknameSheet.vue'
import AppFrame from '@/components/chrome/AppFrame.vue'
import {
  captureInviteCode,
  captureLaunchInviteCode,
  markInviterBound,
  readPendingInviteCode,
} from '@/invite/code'
import { openAfterLogin } from '@/invite/registration'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { isMpWeixin, readPhoneAuthCode, requestWechatLoginCode, type PhoneAuthEvent } from '@/platform/mp-weixin'
import { useUserStore } from '@/stores/user'

const user = useUserStore()
const pending = ref(false)
const errorText = ref('')
const rememberedSubject = ref(isMpWeixin ? '' : readPreviewSubject())
const loginAccount = ref('')
const loginPassword = ref('')
/** 昵称：像手机号一样必选，通过底部弹层确认后才能进入一键登录。 */
const nicknameDraft = ref('')
const nicknameSheetVisible = ref(false)
const nicknameReady = computed(() => nicknameDraft.value.trim().length > 0)
/** 扫码带入的邀请码：登录本身不提交，新用户进注册页时带上。 */
const inviteDraft = ref('')

onLoad((query) => {
  captureInviteCode(query)
  captureLaunchInviteCode()
  inviteDraft.value = readPendingInviteCode()
})

onShow(() => {
  errorText.value = user.authError
  inviteDraft.value = readPendingInviteCode()
  if (!isMpWeixin) rememberedSubject.value = readPreviewSubject()
})

function openNicknameSheet() {
  nicknameSheetVisible.value = true
}

function onNicknameConfirm(nickname: string) {
  nicknameDraft.value = nickname
  nicknameSheetVisible.value = false
}

/**
 * 昵称未选好时，一键登录按钮只是普通按钮：点击先弹昵称选择层，
 * 不会触发手机号授权，保证「昵称 + 手机号」都确认后才提交。
 */
function onLoginBlockedTap() {
  if (pending.value) return
  openNicknameSheet()
  uni.showToast({ title: '请先设置昵称', icon: 'none' })
}

function showPreviewError(message: string) {
  errorText.value = message
}

/**
 * 一键登录（两阶段的第一阶段）：同一个按钮 open-type=getPhoneNumber，
 * 点按后微信弹出手机号授权面板，确认后提交后端判断：
 *   - 已注册用户 → 直接返回会话，进入应用；
 *   - 全新用户 → 返回注册凭证，跳注册页填邀请码（第二阶段）。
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
    const outcome = await postMiniLoginWithPhone({
      code,
      phoneCode,
      ...(nickname ? { nickname } : {}),
    })
    if (outcome.status === 'need_register') {
      // 全新用户：去注册页完成第二阶段（邀请码必填）。扫码带入的邀请码一并传过去。
      pending.value = false
      openPage(
        withQuery(routes.register, {
          ticket: outcome.registerTicket,
          phone: outcome.phoneMasked,
          ...(outcome.nickname ? { nickname: outcome.nickname } : {}),
          ...(inviteDraft.value ? { inviteCode: inviteDraft.value } : {}),
        }),
      )
      return
    }
    acceptSession(outcome.session)
    // 小程序用户注册时邀请人已绑定，登录成功即视为邀请关系已就位。
    markInviterBound(outcome.session.user.id)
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
      <text class="auth-sub">微信授权手机号并确认昵称。已注册用户直接进入；新用户下一步填写邀请码完成注册。</text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>
      <view class="field">
        <text class="field__label">昵称</text>
        <view class="auth-input hit nickname-row" @click="openNicknameSheet">
          <text class="nickname-row__text" :class="{ 'nickname-row__placeholder': !nicknameReady }">
            {{ nicknameReady ? nicknameDraft : '点击选择昵称（必填）' }}
          </text>
          <text class="nickname-row__arrow">›</text>
        </view>
      </view>
      <button
        v-if="nicknameReady"
        class="btn btn-gold btn-block"
        :disabled="pending"
        open-type="getPhoneNumber"
        @getphonenumber="onOneTapLogin"
      >
        {{ pending ? '登录中' : '微信一键登录' }}
      </button>
      <button v-else class="btn btn-gold btn-block" :disabled="pending" @click="onLoginBlockedTap">
        微信一键登录
      </button>
      <text class="hint"
        >登录需要授权手机号，仅用于订单核对与客服联系。所有用户都由邀请注册产生，新用户需持有邀请人的 6 位邀请码。</text
      >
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
    <NicknameSheet
      :visible="nicknameSheetVisible"
      :initial="nicknameDraft"
      @close="nicknameSheetVisible = false"
      @confirm="onNicknameConfirm"
    />
  </AppFrame>
</template>

<style scoped>
.nickname-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.nickname-row__text {
  /* 登录页是深色页，输入框也是深底，已选昵称必须用浅色前景。 */
  color: #f3f6f7;
}

.nickname-row__placeholder {
  color: #8a9197;
}

.nickname-row__arrow {
  color: #8a9197;
  font-size: 18px;
}
</style>
