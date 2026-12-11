<script setup lang="ts">
import { onShow, onUnload } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { getLoginPasswordStatus, postSmsCode, postSetLoginPassword } from '@/api/auth'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { resetTo, routes } from '@/navigation/routes'
import { useUserStore } from '@/stores/user'

const user = useUserStore()
const code = ref('')
const password = ref('')
const confirm = ref('')
const codeCountdown = ref(0)
const pending = ref(false)
const errorText = ref('')
let countdownTimer: ReturnType<typeof setInterval> | null = null

const PASSWORD_RE = /^\S{6,64}$/
const RESEND_COOLDOWN_SECONDS = 60
const phoneMasked = computed(() => {
  const phone = user.phone
  return /^1[3-9]\d{9}$/.test(phone) ? phone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2') : phone
})
const passwordSet = ref(user.passwordSet)
const title = computed(() => (passwordSet.value ? '重设登录密码' : '设置登录密码'))

onShow(() => {
  void getLoginPasswordStatus()
    .then((res) => {
      passwordSet.value = res.set
      user.passwordSet = res.set
    })
    .catch(() => {})
})

onUnload(() => {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
})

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

async function onSendCode() {
  if (pending.value || codeCountdown.value > 0) return
  if (!/^1[3-9]\d{9}$/.test(user.phone)) {
    errorText.value = '当前账号未绑定手机号，无法短信验证'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    await postSmsCode({ phone: user.phone })
    startCountdown()
    uni.showToast({ title: '验证码已发送', icon: 'none' })
  } catch (error) {
    errorText.value = noteAuthFailure(error, '验证码发送失败')
  } finally {
    pending.value = false
  }
}

async function onSubmit() {
  if (pending.value) return
  if (!/^\d{6}$/.test(code.value.trim())) {
    errorText.value = '请输入 6 位短信验证码'
    return
  }
  const next = password.value.trim()
  if (!PASSWORD_RE.test(next)) {
    errorText.value = '密码需为 6–64 位且不含空格'
    return
  }
  if (next !== confirm.value.trim()) {
    errorText.value = '两次输入的密码不一致'
    return
  }
  pending.value = true
  errorText.value = ''
  try {
    const session = await postSetLoginPassword({ code: code.value.trim(), password: next })
    acceptSession(session)
    passwordSet.value = true
    uni.showToast({ title: '登录密码已更新', icon: 'none' })
    const pages = getCurrentPages()
    if (pages.length > 1) uni.navigateBack()
    else resetTo(routes.home)
  } catch (error) {
    errorText.value = noteAuthFailure(error, '登录密码设置失败')
  } finally {
    pending.value = false
  }
}

</script>

<template>
  <AppFrame auth :title="title">
    <view class="auth-page">
      <text class="auth-brand">KANGLINK</text>
      <text class="auth-title">{{ title }}</text>
      <text class="auth-sub">
        登录账号为手机号 {{ phoneMasked }}。通过短信验证后重设登录密码，之后可用手机号 + 密码登录。
      </text>
      <view v-if="errorText" class="notice">{{ errorText }}</view>

      <view class="field">
        <text class="field__label">短信验证码</text>
        <view class="sms-code-row">
          <input
            v-model="code"
            class="auth-input sms-code-row__input"
            maxlength="6"
            type="number"
            placeholder="6 位验证码"
          />
          <view
            class="sms-code-row__btn hit"
            :class="{ disabled: codeCountdown > 0 || pending }"
            @click="onSendCode"
          >
            {{ codeCountdown > 0 ? `${codeCountdown}s 后重发` : '获取验证码' }}
          </view>
        </view>
      </view>
      <view class="field">
        <text class="field__label">新登录密码</text>
        <input
          v-model="password"
          class="auth-input"
          maxlength="64"
          password
          placeholder="6–64 位，不含空格"
        />
      </view>
      <view class="field">
        <text class="field__label">确认登录密码</text>
        <input
          v-model="confirm"
          class="auth-input"
          maxlength="64"
          password
          placeholder="再次输入登录密码"
        />
      </view>
      <view class="btn btn-gold btn-block hit" :class="{ disabled: pending }" @click="onSubmit">
        {{ pending ? '提交中' : passwordSet ? '确认修改' : '确认设置' }}
      </view>
    </view>
  </AppFrame>
</template>

<style scoped>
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

.auth-skip {
  display: block;
  margin-top: 18px;
  text-align: center;
  color: #8a9197;
  font-size: 13px;
}
</style>
