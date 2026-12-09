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
import {
  postPasswordLogin,
  postSmsCode,
  postSmsLogin,
  postSmsRegister,
} from '@/api/auth'
import { refreshSignedInUser } from '@/auth/refresh-session'
import { takeAuthReturn } from '@/auth/require-login'
import { resetTo, routes } from '@/navigation/routes'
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
  // #ifdef H5
  // 邀请链接的 hash 指向登录页；已登录用户不该停留登录/注册页。
  // 等会话刷新结束再判断，避免 token 已失效时误跳到受保护页又被踢回，形成来回跳。
  if (user.token) {
    void refreshSignedInUser({ quiet: true }).then(() => {
      if (user.token) resetTo(routes.mine)
    })
  }
  // #endif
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
type H5LoginMode = 'password' | 'sms'
/** 默认密码登录，可切到验证码登录；新用户走验证码注册并设置密码。 */
const loginMode = ref<H5LoginMode>('password')
const passwordPhone = ref('')
const passwordValue = ref('')
const smsPhone = ref('')
const smsCode = ref('')
const codeCountdown = ref(0)
let countdownTimer: ReturnType<typeof setInterval> | null = null

/** 第二阶段：验证码已通过，本页就地补全昵称/邀请码/密码，不再输入验证码。 */
const registerTicket = ref('')
const phoneMasked = ref('')
/** true = 老用户补全资料；false = 全新用户注册。 */
const profileExisting = ref(false)
/** 已绑定的邀请码：回填后不可更改。 */
const inviteLocked = ref(false)
const smsNickname = ref('')
const smsInviteCode = ref('')
const smsPassword = ref('')
const smsPasswordConfirm = ref('')

const PHONE_RE = /^1[3-9]\d{9}$/
const PASSWORD_RE = /^\S{6,64}$/
/** 服务端重发冷却是 60 秒；倒计时只作用于「获取验证码」按钮。 */
const RESEND_COOLDOWN_SECONDS = 60

function switchLoginMode(mode: H5LoginMode) {
  if (pending.value) return
  loginMode.value = mode
  errorText.value = ''
}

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
  if (!PHONE_RE.test(phone)) {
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

/** H5 默认登录：手机号 + 登录密码。 */
async function onPasswordLogin() {
  if (pending.value) return
  const phone = passwordPhone.value.trim()
  const password = passwordValue.value.trim()
  if (!PHONE_RE.test(phone)) {
    errorText.value = '请输入正确的 11 位手机号'
    return
  }
  if (!PASSWORD_RE.test(password)) {
    errorText.value = '密码需为 6–64 位且不含空格'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    finishLogin(await postPasswordLogin({ account: phone, password }))
  } catch (error) {
    errorText.value = noteAuthFailure(error, '账号或密码不正确')
  } finally {
    pending.value = false
  }
}

/**
 * H5 验证码登录第一阶段：手机号 + 验证码。
 * 已注册且三项齐全 → 直接进应用；新用户或缺项老用户 → 本页就地补全，
 * 验证码只发一次且保持有效，补全阶段不再输入验证码。
 */
async function onSmsLogin() {
  if (pending.value || registerTicket.value) return
  const phone = smsPhone.value.trim()
  const code = smsCode.value.trim()
  if (!PHONE_RE.test(phone)) {
    errorText.value = '请输入正确的 11 位手机号'
    return
  }
  if (!/^\d{6}$/.test(code)) {
    errorText.value = '请输入 6 位短信验证码'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    const outcome = await postSmsLogin({ phone, code })
    if (outcome.status === 'need_profile') {
      registerTicket.value = outcome.registerTicket
      phoneMasked.value = outcome.phoneMasked
      profileExisting.value = outcome.existing
      // 已设置项回填；邀请码已绑定则锁定，不再让用户修改。
      smsNickname.value = outcome.nickname || ''
      smsInviteCode.value = outcome.inviteCode || inviteDraft.value
      inviteLocked.value = Boolean(outcome.inviteCode)
      // 密码不回显，两次都留空由用户重新确认。
      smsPassword.value = ''
      smsPasswordConfirm.value = ''
      return
    }
    finishLogin(outcome.session)
  } catch (error) {
    errorText.value = noteAuthFailure(error, '登录未完成')
  } finally {
    pending.value = false
  }
}

/** H5 第二阶段：昵称 + 邀请码 + 两次密码，完成建号或补全资料并登录。 */
async function onSmsRegister() {
  if (pending.value || !registerTicket.value) return
  const nickname = smsNickname.value.trim()
  const invite = smsInviteCode.value.trim()
  const password = smsPassword.value.trim()
  const confirm = smsPasswordConfirm.value.trim()
  if (!nickname || /\s/.test(nickname)) {
    errorText.value = '请填写昵称（不能包含空格）'
    return
  }
  if (nickname.length > 32) {
    errorText.value = '昵称最多 32 个字符'
    return
  }
  if (!isInviteCode(invite)) {
    errorText.value = '请填写 6 位数字邀请码'
    return
  }
  if (!PASSWORD_RE.test(password)) {
    errorText.value = '密码需为 6–64 位且不含空格'
    return
  }
  if (password !== confirm) {
    errorText.value = '两次输入的密码不一致'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    const session = await postSmsRegister({
      registerTicket: registerTicket.value,
      inviteCode: invite,
      nickname,
      password,
      passwordConfirm: confirm,
    })
    uni.showToast({ title: profileExisting.value ? '资料已完善' : '注册成功', icon: 'none' })
    finishLogin(session)
  } catch (error) {
    errorText.value = noteAuthFailure(error, profileExisting.value ? '资料完善失败' : '注册未完成')
  } finally {
    pending.value = false
  }
}

function onSmsReset() {
  registerTicket.value = ''
      phoneMasked.value = ''
      profileExisting.value = false
      inviteLocked.value = false
      smsNickname.value = ''
      smsInviteCode.value = ''
      smsPassword.value = ''
      smsPasswordConfirm.value = ''
      errorText.value = ''
}

/** 暂不登录：回到登录前的页面；没有上一页就回首页。 */
function onSkipLogin() {
  if (pending.value) return
  takeAuthReturn()
  const pages = getCurrentPages()
  if (pages.length > 1) uni.navigateBack()
  else resetTo(routes.home)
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
      <text class="auth-title">登录 / 注册</text>
      <view class="auth-tabs">
        <view
          class="auth-tab hit"
          :class="{ 'auth-tab--active': loginMode === 'password' }"
          @click="switchLoginMode('password')"
          >密码登录</view
        >
        <view
          class="auth-tab hit"
          :class="{ 'auth-tab--active': loginMode === 'sms' }"
          @click="switchLoginMode('sms')"
          >验证码登录</view
        >
      </view>
      <text class="auth-sub">
        {{
          loginMode === 'password'
            ? '手机号 + 登录密码。未设置密码请先切到验证码登录完成注册或补全资料。'
            : '手机号 + 短信验证码。已注册且资料齐全直接登录，否则在下方补全资料。'
        }}
      </text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>

      <template v-if="loginMode === 'password'">
        <view class="field">
          <text class="field__label">手机号</text>
          <input
            v-model="passwordPhone"
            class="auth-input"
            maxlength="11"
            type="number"
            placeholder="11 位手机号"
          />
        </view>
        <view class="field">
          <text class="field__label">登录密码</text>
          <input
            v-model="passwordValue"
            class="auth-input"
            maxlength="64"
            password
            placeholder="6–64 位，不含空格"
            @confirm="onPasswordLogin"
          />
        </view>
        <view class="btn btn-gold btn-block hit" :class="{ disabled: pending }" @click="onPasswordLogin">
          {{ pending ? '登录中' : '登录' }}
        </view>
        <text class="hint">还没有账号或尚未设置登录密码？切到「验证码登录」完成注册或补全资料。</text>
      </template>

      <template v-else>
        <template v-if="!registerTicket">
          <view class="field">
            <text class="field__label">手机号</text>
            <input
              v-model="smsPhone"
              class="auth-input"
              maxlength="11"
              type="number"
              placeholder="11 位手机号"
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
              />
              <view
                class="sms-code-row__btn hit"
                :class="{ disabled: codeCountdown > 0 || pending }"
                @click="onSendSmsCode"
              >
                {{ codeCountdown > 0 ? `${codeCountdown}s 后重发` : '获取验证码' }}
              </view>
            </view>
          </view>
          <view class="btn btn-gold btn-block hit" :class="{ disabled: pending }" @click="onSmsLogin">
            {{ pending ? '登录中' : '登录' }}
          </view>
          <text class="hint">登录需要短信验证，仅用于订单核对与客服联系。扫邀请码打开时会自动带入邀请码。</text>
        </template>

        <!-- 阶段二：验证码已通过，本页就地补全三项，不再输入验证码 -->
        <template v-else>
          <view class="sms-register">
            <text class="sms-register__title">
              {{ profileExisting ? '该手机号（' + phoneMasked + '）资料未完善' : '该手机号（' + phoneMasked + '）尚未注册' }}
            </text>
            <text class="sms-register__sub">
              {{
                profileExisting
                  ? '验证码已通过。请补全昵称、邀请码和登录密码；已设置的项已回填，邀请码不可更改。'
                  : '验证码已通过。填写昵称、邀请人的 6 位邀请码并设置登录密码，即完成注册并登录。'
              }}
            </text>
            <view class="field">
              <text class="field__label">昵称</text>
              <input
                v-model="smsNickname"
                class="auth-input"
                maxlength="32"
                type="text"
                placeholder="必填，不能包含空格"
              />
            </view>
            <view class="field">
              <text class="field__label">邀请码{{ inviteLocked ? '（已设置，不可更改）' : '' }}</text>
              <input
                v-model="smsInviteCode"
                class="auth-input"
                :class="{ 'auth-input--readonly': inviteLocked }"
                maxlength="6"
                type="number"
                :disabled="inviteLocked"
                placeholder="6 位数字邀请码（必填）"
              />
            </view>
            <view class="field">
              <text class="field__label">设置登录密码</text>
              <input
                v-model="smsPassword"
                class="auth-input"
                maxlength="64"
                password
                placeholder="6–64 位，不含空格"
              />
            </view>
            <view class="field">
              <text class="field__label">确认登录密码</text>
              <input
                v-model="smsPasswordConfirm"
                class="auth-input"
                maxlength="64"
                password
                placeholder="再次输入登录密码"
              />
            </view>
            <view class="btn btn-gold btn-block hit" :class="{ disabled: pending }" @click="onSmsRegister">
              {{ pending ? '提交中' : profileExisting ? '完善资料并登录' : '完成注册并登录' }}
            </view>
            <text class="sms-register__back hit" @click="onSmsReset">返回修改手机号</text>
          </view>
        </template>
      </template>

      <view class="auth-skip hit" @click="onSkipLogin">暂不登录</view>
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
.auth-tabs {
  display: flex;
  flex-direction: row;
  gap: 8px;
  margin-bottom: 14px;
}

.auth-tab {
  flex: 1;
  padding: 10px 0;
  text-align: center;
  border-radius: 10px;
  border: 1px solid rgba(243, 246, 247, 0.18);
  color: #8a9197;
  font-size: 14px;
}

.auth-tab--active {
  border-color: rgba(245, 226, 176, 0.55);
  background: rgba(245, 226, 176, 0.12);
  color: #f5e2b0;
}

.auth-skip {
  display: block;
  margin-top: 18px;
  text-align: center;
  color: #8a9197;
  font-size: 13px;
}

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

.auth-input--readonly {
  opacity: 0.75;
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
