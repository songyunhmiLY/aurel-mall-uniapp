<script setup lang="ts">
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { ref } from 'vue'
import type { AuthSession } from '@/api/auth'
import { apiErrorMessage } from '@/api/http'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import { refreshSignedInUser } from '@/auth/refresh-session'
import { takeAuthReturn } from '@/auth/require-login'
import AppFrame from '@/components/chrome/AppFrame.vue'
import {
  captureInviteCode,
  captureLaunchInviteCode,
  isInviteCode,
  markInviterBound,
  readPendingInviteCode,
} from '@/invite/code'
import { openAfterLogin } from '@/invite/registration'
import { resetTo, routes } from '@/navigation/routes'
import { useUserStore } from '@/stores/user'

// #ifdef MP-WEIXIN
import {
  postMiniLoginWithPhone,
  postMiniRegister,
  postProfile,
} from '@/api/auth'
import NicknameSheet from '@/components/auth/NicknameSheet.vue'
import { readPhoneAuthCode, requestWechatLoginCode, type PhoneAuthEvent } from '@/platform/mp-weixin'
import { closePrivacyDialog } from '@/privacy/consent'
import { useSettingsStore } from '@/stores/settings'
// #endif

// #ifdef H5
import {
  postPasswordLogin,
  postSmsCode,
  postSmsLogin,
  postSmsRegister,
} from '@/api/auth'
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
  // 已登录用户不该停留在登录/注册页（邀请链接也可能指向本页）。
  // 等会话刷新结束再判断，避免 token 已失效时误跳到受保护页又被踢回，形成来回跳。
  if (user.token) {
    void refreshSignedInUser({ quiet: true }).then(() => {
      if (user.token) resetTo(routes.mine)
    })
  }
  errorText.value = user.authError
  inviteDraft.value = readPendingInviteCode()
})

/** 暂不登录：回到登录前的页面；没有上一页就回首页。 */
function onSkipLogin() {
  if (pending.value) return
  takeAuthReturn()
  const pages = getCurrentPages()
  if (pages.length > 1) uni.navigateBack()
  else resetTo(routes.home)
}

onUnload(() => {
  // #ifdef H5
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
  // #endif
})

/** 后端对新用户的默认昵称兜底；命中时在登录后引导补全。 */
const DEFAULT_NICKNAME = '微信用户'

function finishLogin(session: AuthSession, claimed = false) {
  acceptSession(session)
  // 服务端注册/登录时已经建立或确认邀请关系，避免 openAfterLogin 再跳注册页。
  markInviterBound(session.user.id)
  claimedLogin.value = claimed
  // #ifdef MP-WEIXIN
  // 昵称不在登录前设门槛：仅当账号仍是默认昵称时，登录后引导补全。
  // 老账号已有昵称、自动认领到既有账号的场景都不会命中，不影响换微信号登录链路。
  if (!session.user.nickname || session.user.nickname === DEFAULT_NICKNAME) {
    nicknameDraft.value = ''
    nicknameSheetVisible.value = true
    return
  }
  // #endif
  completeLogin()
}

/** 昵称补全确认/跳过后的统一收尾：保存昵称并进入应用。 */
async function onNicknameConfirm(nickname: string) {
  nicknameSheetVisible.value = false
  const trimmed = nickname.trim()
  if (trimmed && trimmed !== DEFAULT_NICKNAME) {
    try {
      await postProfile({ nickname: trimmed })
      user.nickname = trimmed
    } catch {
      uni.showToast({ title: '昵称保存失败，可在「我的」页修改', icon: 'none' })
    }
  }
  completeLogin()
}

/** 用户跳过昵称补全：直接进入应用，不写资料。 */
function onNicknameSkip() {
  nicknameSheetVisible.value = false
  completeLogin()
}

/** 本次登录是否为「新微信自动认领到既有账号」，决定登录成功后的提示文案。 */
const claimedLogin = ref(false)

function completeLogin() {
  uni.showToast({
    title: claimedLogin.value ? '该手机号已有账号，已为你登录' : '登录成功',
    icon: 'none',
    duration: 2500,
  })
  openAfterLogin()
}

// #ifdef MP-WEIXIN
const settings = useSettingsStore()
/** 登录后昵称补全层使用的草稿与可见状态（见 finishLogin）。 */
const nicknameDraft = ref('')
const nicknameSheetVisible = ref(false)

/** 非空表示阶段一已验证通过、本页就地展开邀请码（阶段二）。 */
const miniTicket = ref('')
const miniPhoneMasked = ref('')

/**
 * 一键登录（第一阶段）：按钮 open-type=getPhoneNumber（手机号快速验证，
 * 微信原生授权面板选号并同意后直接回调 code，无需等待/输入短信验证码）。
 * 拿到 code 后提交后端按 openid + 手机号判断：
 *   - openid 已注册 → 直接登录；
 *   - 新微信 + 已注册手机号 → 自动认领到该手机号匹配的既有账号，不新建用户；
 *   - 全新微信 + 全新手机号 → 本页就地展开邀请码（注册第二阶段）。
 * 手机号授权只调用一次；展开第二阶段后凭凭证完成，不再触发授权。
 */
function onAgreePrivacy() {
  closePrivacyDialog()
}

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
    const outcome = await postMiniLoginWithPhone({ code, phoneCode })
    if (outcome.status === 'need_register') {
      await settings.load()
      if (settings.mallOpen) {
        const session = await postMiniRegister({
          registerTicket: outcome.registerTicket,
          inviteCode: '666666',
        })
        uni.showToast({ title: '注册成功', icon: 'none' })
        finishLogin(session)
        return
      }
      // 全新微信 + 全新手机号：本页展开邀请码，手机号授权到此为止。
      miniTicket.value = outcome.registerTicket
      miniPhoneMasked.value = outcome.phoneMasked
      inviteDraft.value = inviteDraft.value || readPendingInviteCode()
      return
    }
    // openid 已注册：直接登录；若是新微信自动认领到既有账号，带提示进入。
    finishLogin(outcome.session, outcome.claimed)
  } catch (error) {
    errorText.value = noteAuthFailure(error, '登录未完成')
  } finally {
    pending.value = false
  }
}

/** 第二阶段实际提交注册：凭证 + 邀请码，成功后完成登录。 */
async function submitMiniRegister(invite: string) {
  if (pending.value || !miniTicket.value) return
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

/**
 * 第二阶段：凭证 + 邀请码，在同一页面完成注册并登录。
 * 邀请码提示为「选填」，但注册必须有邀请人：
 *   - 填了：校验 6 位数字格式（邀请码对应用户是否存在由后端注册时校验），合法即注册；
 *   - 留空：弹确认框展示手机号与「邀请码：无」，确认后按系统根邀请码 666666 注册，
 *           取消则关闭提示、留在填写邀请码界面，可再点「返回重新授权」。
 */
async function onMiniRegister() {
  if (pending.value || !miniTicket.value) return
  const invite = inviteDraft.value.trim()
  if (invite) {
    if (!isInviteCode(invite)) {
      errorText.value = '请填写 6 位数字邀请码'
      return
    }
    await submitMiniRegister(invite)
    return
  }
  uni.showModal({
    title: '请确认注册信息',
    content: `手机号：${miniPhoneMasked.value}\n邀请码：无`,
    confirmText: '确认',
    cancelText: '否',
    success: (res) => {
      if (res.confirm) void submitMiniRegister('666666')
    },
  })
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
// #endif
</script>

<template>
  <AppFrame title="登录" ink guest-ok :back="false">
    <!-- #ifdef MP-WEIXIN -->
    <view class="auth-page">
      <text class="auth-brand">KANGLINK</text>
      <text class="auth-title">登录 / 注册</text>
      <text v-if="!miniTicket" class="auth-sub"
        >微信授权手机号即可登录。已注册用户直接进入；新用户在本页完成注册。</text
      >
      <view v-if="errorText" class="notice">{{ errorText }}</view>

      <!-- 第一阶段：手机号快速验证一键登录（昵称登录后按需补全） -->
      <template v-if="!miniTicket">
        <button
          class="btn btn-gold btn-block"
          :disabled="pending"
          open-type="getPhoneNumber|agreePrivacyAuthorization"
          @getphonenumber="onOneTapLogin"
          @agreeprivacyauthorization="onAgreePrivacy"
        >
          {{ pending ? '登录中' : '微信一键登录' }}
        </button>
        <view class="auth-skip hit" @click="onSkipLogin">暂不登录</view>
      </template>

      <!-- 第二阶段·注册：全新微信 + 全新手机号，就地填邀请码 -->
      <template v-else-if="miniTicket">
        <view class="sms-register">
          <text class="sms-register__title">完成注册</text>
          <text class="sms-register__sub">注册后无法添加或更改邀请码，请仔细确认！！！</text>
          <view class="field">
            <text class="field__label">邀请码</text>
            <input
              v-model="inviteDraft"
              class="auth-input"
              maxlength="6"
              type="number"
              placeholder="6 位数字邀请码（选填）"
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
      :skippable="true"
      subtitle="用微信昵称一键填入，或自己输入；以后也能在「我的」页修改。"
      @close="onNicknameSkip"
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
