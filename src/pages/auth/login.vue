<script setup lang="ts">
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import type { AuthSession } from '@/api/auth'
import { apiErrorMessage } from '@/api/http'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import {
  captureInviteCode,
  captureLaunchInviteCode,
  isInviteCode,
  markInviterBound,
  readPendingInviteCode,
} from '@/invite/code'
import { openAfterLogin } from '@/invite/registration'
import { useUserStore } from '@/stores/user'

// #ifdef MP-WEIXIN
import { postMiniLoginWithPhone, postMiniRegister } from '@/api/auth'
import NicknameSheet from '@/components/auth/NicknameSheet.vue'
import { readPhoneAuthCode, requestWechatLoginCode, type PhoneAuthEvent } from '@/platform/mp-weixin'
// #endif

// #ifdef H5
import { postPasswordLogin, postSmsCode, postSmsLogin, postSmsRegister } from '@/api/auth'
import PreviewAccountLogin from '@/components/auth/PreviewAccountLogin.vue'
import { readPreviewSubject, switchPreviewSubject } from '@/auth/preview-entry'
// #endif

const user = useUserStore()
const pending = ref(false)
const errorText = ref('')
/** 扫码带入的邀请码：登录本身不提交，未注册时预填到本页邀请码输入框。 */
const inviteDraft = ref('')

onLoad((query) => {
  captureInviteCode(query)
  captureLaunchInviteCode()
  inviteDraft.value = readPendingInviteCode()
})

onShow(() => {
  errorText.value = user.authError
  inviteDraft.value = readPendingInviteCode()
})

function finishLogin(session: AuthSession) {
  acceptSession(session)
  // 服务端注册/登录时已经建立或确认邀请关系，避免 openAfterLogin 再跳注册页。
  markInviterBound(session.user.id)
  uni.showToast({ title: '登录成功', icon: 'none' })
  openAfterLogin()
}

// #ifdef MP-WEIXIN
/** 昵称：像手机号一样必选，通过底部弹层确认后才能进入一键登录。 */
const nicknameDraft = ref('')
const nicknameSheetVisible = ref(false)
const nicknameReady = computed(() => nicknameDraft.value.trim().length > 0)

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

/** 非空表示阶段一已验证通过、本页就地展开邀请码（阶段二）。 */
const miniTicket = ref('')
const miniPhoneMasked = ref('')

/**
 * 一键登录（两阶段的第一阶段）：同一个按钮 open-type=getPhoneNumber，
 * 点按后微信弹出手机号授权面板，确认后提交后端判断：
 *   - 已注册用户 → 直接返回会话，进入应用；
 *   - 全新用户 → 返回注册凭证，本页就地展开邀请码（第二阶段）。
 * 手机号授权只调用一次；展开邀请码后不再触发授权，凭凭证完成注册。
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
      // 全新用户：本页展开邀请码，手机号授权到此为止，不再重复调用。
      miniTicket.value = outcome.registerTicket
      miniPhoneMasked.value = outcome.phoneMasked
      inviteDraft.value = inviteDraft.value || readPendingInviteCode()
      return
    }
    finishLogin(outcome.session)
  } catch (error) {
    errorText.value = noteAuthFailure(error, '登录未完成')
  } finally {
    pending.value = false
  }
}

/** 第二阶段：凭证 + 邀请码，在同一页面完成注册并登录。 */
async function onMiniRegister() {
  if (pending.value || !miniTicket.value) return
  const invite = inviteDraft.value.trim()
  if (!isInviteCode(invite)) {
    errorText.value = '请填写 6 位数字邀请码'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    const session = await postMiniRegister({
      registerTicket: miniTicket.value,
      inviteCode: invite,
    })
    uni.showToast({ title: '注册成功', icon: 'none' })
    finishLogin(session)
  } catch (error) {
    errorText.value = noteAuthFailure(error, '注册未完成')
  } finally {
    pending.value = false
  }
}

function onMiniReset() {
  miniTicket.value = ''
  miniPhoneMasked.value = ''
  errorText.value = ''
}
// #endif

// #ifdef H5
const smsPhone = ref('')
const smsCode = ref('')
const smsNickname = ref('')
const smsInviteCode = ref('')
/** 非空表示阶段一已验证通过、本页展开邀请码输入（阶段二）。 */
const registerTicket = ref('')
const phoneMasked = ref('')
const codeCountdown = ref(0)
const showAlternatives = ref(false)
const rememberedSubject = ref(readPreviewSubject())
const loginAccount = ref('')
const loginPassword = ref('')
let countdownTimer: ReturnType<typeof setInterval> | null = null

/** 服务端重发冷却是 60 秒；倒计时只作用于「获取验证码」按钮。 */
const RESEND_COOLDOWN_SECONDS = 60

function startCountdown() {
  if (countdownTimer) clearInterval(countdownTimer)
  codeCountdown.value = RESEND_COOLDOWN_SECONDS
  countdownTimer = setInterval(() => {
    codeCountdown.value -= 1
    if (codeCountdown.value <= 0 && countdownTimer) {
      clearInterval(countdownTimer)
      countdownTimer = null
    }
  }, 1000)
}

onUnload(() => {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
})

async function onSendSmsCode() {
  if (pending.value || codeCountdown.value > 0 || registerTicket.value) return
  const phone = smsPhone.value.trim()
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    errorText.value = '请输入正确的 11 位手机号'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    await postSmsCode({ phone })
    startCountdown()
    uni.showToast({ title: '验证码已发送', icon: 'none' })
  } catch (error) {
    errorText.value = apiErrorMessage(error, '验证码发送失败')
  } finally {
    pending.value = false
  }
}

/**
 * H5 短信登录第一阶段：手机号 + 验证码 + 昵称。
 * 已注册 → 直接进应用；未注册 → 本页就地展开邀请码，验证码保持有效、无需重新获取。
 */
async function onSmsLogin() {
  if (pending.value || registerTicket.value) return
  const phone = smsPhone.value.trim()
  const code = smsCode.value.trim()
  const nickname = smsNickname.value.trim()
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    errorText.value = '请输入正确的 11 位手机号'
    return
  }
  if (!/^\d{6}$/.test(code)) {
    errorText.value = '请输入 6 位短信验证码'
    return
  }
  if (!nickname) {
    errorText.value = '请填写昵称'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    const outcome = await postSmsLogin({ phone, code, nickname })
    if (outcome.status === 'need_register') {
      registerTicket.value = outcome.registerTicket
      phoneMasked.value = outcome.phoneMasked
      smsInviteCode.value = inviteDraft.value
      return
    }
    finishLogin(outcome.session)
  } catch (error) {
    errorText.value = noteAuthFailure(error, '登录未完成')
  } finally {
    pending.value = false
  }
}

/** H5 短信注册第二阶段：凭证 + 邀请码，在同一个页面完成。 */
async function onSmsRegister() {
  if (pending.value || !registerTicket.value) return
  const invite = smsInviteCode.value.trim()
  if (!isInviteCode(invite)) {
    errorText.value = '请填写 6 位数字邀请码'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    const session = await postSmsRegister({
      registerTicket: registerTicket.value,
      inviteCode: invite,
    })
    uni.showToast({ title: '注册成功', icon: 'none' })
    finishLogin(session)
  } catch (error) {
    errorText.value = noteAuthFailure(error, '注册未完成')
  } finally {
    pending.value = false
  }
}

function onSmsReset() {
  registerTicket.value = ''
  phoneMasked.value = ''
  smsInviteCode.value = ''
  errorText.value = ''
}

function showPreviewError(message: string) {
  errorText.value = message
}

/** 后台创建的空白用户走账号密码登录，登录后按原有流程去注册页提交邀请码。 */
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

/** 开发预览身份，仅在服务端打开 ALLOW_PREVIEW_AUTH 时可用。 */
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
// #endif
</script>

<template>
  <AppFrame title="登录" ink guest-ok :back="false">
    <!-- #ifdef MP-WEIXIN -->
    <view class="auth-page">
      <text class="auth-brand">KANGLINK</text>
      <text class="auth-title">欢迎回来</text>
      <text v-if="!miniTicket" class="auth-sub">微信授权手机号并确认昵称。已注册用户直接进入；新用户在本页填写邀请码完成注册。</text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>

      <template v-if="!miniTicket">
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
      </template>

      <!-- 阶段二：手机号已授权验证，本页就地展开邀请码，不再触发手机号授权 -->
      <template v-else>
        <view class="sms-register">
          <text class="sms-register__title">该手机号（{{ miniPhoneMasked }}）尚未注册</text>
          <text class="sms-register__sub">手机号已验证通过。填写邀请人的 6 位邀请码即可完成注册，无需重新授权手机号。</text>
          <view class="field">
            <text class="field__label">邀请码</text>
            <input
              v-model="inviteDraft"
              class="auth-input"
              maxlength="6"
              type="number"
              placeholder="6 位数字邀请码（必填）"
            />
          </view>
          <view class="btn btn-gold btn-block hit" :class="{ disabled: pending }" @click="onMiniRegister">
            {{ pending ? '注册中' : '完成注册' }}
          </view>
          <text class="sms-register__back hit" @click="onMiniReset">返回重新授权</text>
        </view>
      </template>
    </view>
    <!-- #endif -->

    <!-- #ifdef H5 -->
    <view class="auth-page">
      <text class="auth-brand">KANGLINK</text>
      <text class="auth-title">欢迎回来</text>
      <text class="auth-sub">手机号 + 短信验证码登录。新用户在本页填写邀请码即可完成注册，所有用户都由邀请产生。</text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>

      <view class="field">
        <text class="field__label">手机号</text>
        <input
          v-model="smsPhone"
          class="auth-input"
          maxlength="11"
          type="number"
          placeholder="11 位手机号"
          :disabled="!!registerTicket"
        />
      </view>
      <view class="field">
        <text class="field__label">短信验证码</text>
        <view class="sms-code-row">
          <input
            v-model="smsCode"
            class="auth-input sms-code-row__input"
            maxlength="6"
            type="number"
            placeholder="6 位验证码"
            :disabled="!!registerTicket"
          />
          <view
            class="sms-code-row__btn hit"
            :class="{ disabled: codeCountdown > 0 || pending || !!registerTicket }"
            @click="onSendSmsCode"
          >
            {{ codeCountdown > 0 ? `${codeCountdown}s 后重发` : '获取验证码' }}
          </view>
        </view>
      </view>
      <view class="field">
        <text class="field__label">昵称</text>
        <input
          v-model="smsNickname"
          class="auth-input"
          maxlength="32"
          type="text"
          placeholder="必填，用于展示"
          :disabled="!!registerTicket"
        />
      </view>

      <!-- 阶段二：验证码已通过，就地展开邀请码，无需重新获取验证码 -->
      <template v-if="registerTicket">
        <view class="sms-register">
          <text class="sms-register__title">该手机号（{{ phoneMasked }}）尚未注册</text>
          <text class="sms-register__sub">验证码已验证通过。填写邀请人的 6 位邀请码即可完成注册，验证码保持有效、无需重新获取。</text>
          <view class="field">
            <text class="field__label">邀请码</text>
            <input
              v-model="smsInviteCode"
              class="auth-input"
              maxlength="6"
              type="number"
              placeholder="6 位数字邀请码（必填）"
            />
          </view>
          <view class="btn btn-gold btn-block hit" :class="{ disabled: pending }" @click="onSmsRegister">
            {{ pending ? '注册中' : '完成注册' }}
          </view>
          <text class="sms-register__back hit" @click="onSmsReset">返回修改手机号</text>
        </view>
      </template>
      <view v-else class="btn btn-gold btn-block hit" :class="{ disabled: pending }" @click="onSmsLogin">
        {{ pending ? '登录中' : '登录 / 下一步' }}
      </view>

      <text class="hint">登录需要短信验证，仅用于订单核对与客服联系。扫邀请码打开时会自动带入邀请码。</text>

      <view class="auth-switch hit" @click="showAlternatives = !showAlternatives">
        {{ showAlternatives ? '收起其他登录方式' : '其他登录方式' }}
      </view>
      <template v-if="showAlternatives">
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
        <view class="auth-divider">开发预览（仅测试环境启用）</view>
        <PreviewAccountLogin
          :pending="pending"
          :remembered="rememberedSubject"
          @enter="enterPreview"
          @error="showPreviewError"
        />
      </template>
    </view>
    <!-- #endif -->

    <!-- #ifdef MP-WEIXIN -->
    <NicknameSheet
      :visible="nicknameSheetVisible"
      :initial="nicknameDraft"
      @close="nicknameSheetVisible = false"
      @confirm="onNicknameConfirm"
    />
    <!-- #endif -->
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

.sms-code-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.sms-code-row__input {
  flex: 1;
  min-width: 0;
}

.sms-code-row__btn {
  flex: none;
  padding: 10px 14px;
  border: 1px solid rgba(243, 246, 247, 0.28);
  border-radius: 10px;
  color: #f3f6f7;
  font-size: 13px;
  white-space: nowrap;
}

.sms-code-row__btn.disabled {
  opacity: 0.4;
}

.sms-register {
  margin-top: 8px;
  padding: 16px;
  border: 1px solid rgba(243, 246, 247, 0.14);
  border-radius: 14px;
}

.sms-register__title {
  display: block;
  color: #f3f6f7;
  font-size: 15px;
  margin-bottom: 8px;
}

.sms-register__sub {
  display: block;
  color: #8a9197;
  font-size: 12px;
  line-height: 1.6;
  margin-bottom: 16px;
}

.sms-register__back {
  display: block;
  margin-top: 14px;
  text-align: center;
  color: #8a9197;
  font-size: 13px;
}
</style>
