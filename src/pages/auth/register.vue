<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { computed, ref, watch } from 'vue'
import { postMiniLoginWithPhone } from '@/api/auth'
import { apiErrorMessage } from '@/api/http'
import { acceptSession, noteAuthFailure } from '@/auth/account-session'
import { readPreviewSubject, switchPreviewSubject } from '@/auth/preview-entry'
import PreviewAccountLogin from '@/components/auth/PreviewAccountLogin.vue'
import NicknameSheet from '@/components/auth/NicknameSheet.vue'
import AppFrame from '@/components/chrome/AppFrame.vue'
import {
  captureInviteCode,
  captureLaunchInviteCode,
  hasInviterBound,
  isInviteCode,
  readPendingInviteCode,
} from '@/invite/code'
import { submitInviteRegistration } from '@/invite/registration'
import { resetTo, routes } from '@/navigation/routes'
import { isMpWeixin, readPhoneAuthCode, requestWechatLoginCode, type PhoneAuthEvent } from '@/platform/mp-weixin'
import { useUserStore } from '@/stores/user'

const user = useUserStore()
const inviteCode = ref('')
const attachedOnOpen = ref(false)
const pending = ref(false)
const attempted = ref('')
const errorText = ref('')
const loginError = ref('')
const rememberedSubject = ref(isMpWeixin ? '' : readPreviewSubject())
/** 昵称：与登录页一致，弹层必选后才能一键登录。 */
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

/** 昵称未选好时不触发手机号授权，先弹昵称选择层。 */
function onLoginBlockedTap() {
  if (pending.value) return
  openNicknameSheet()
  uni.showToast({ title: '请先设置昵称', icon: 'none' })
}

onLoad((query) => {
  const attached = captureInviteCode(query) || captureLaunchInviteCode()
  if (attached) {
    inviteCode.value = attached
    attachedOnOpen.value = true
    return
  }
  inviteCode.value = readPendingInviteCode()
})

onShow(() => {
  if (!isMpWeixin) rememberedSubject.value = readPreviewSubject()
  void afterSession()
})

function showLoginError(message: string) {
  loginError.value = message
}

watch(
  () => user.userId,
  (userId) => {
    if (userId) void afterSession()
  },
)

async function afterSession() {
  if (!user.token || !user.userId || pending.value) return
  if (user.member || hasInviterBound(user.userId)) {
    resetTo(routes.home)
    return
  }
  const code = inviteCode.value.trim()
  if (!attachedOnOpen.value || !isInviteCode(code) || attempted.value === code) return
  attempted.value = code
  await submit()
}

/** 与登录页一致的一键登录：手机号授权必选，未授权手机号不允许登录注册。 */
async function onOneTapLogin(event: PhoneAuthEvent) {
  if (pending.value) return
  const phoneCode = readPhoneAuthCode(event)
  if (!phoneCode) {
    loginError.value = '需要授权手机号才能登录，请重试并确认授权'
    return
  }
  pending.value = true
  loginError.value = ''
  try {
    const code = await requestWechatLoginCode()
    const invite = inviteCode.value.trim()
    acceptSession(
      await postMiniLoginWithPhone({
        code,
        phoneCode,
        ...(nicknameDraft.value.trim() ? { nickname: nicknameDraft.value.trim() } : {}),
        ...(invite ? { inviteCode: invite } : {}),
      }),
    )
    pending.value = false
    await afterSession()
  } catch (error) {
    loginError.value = noteAuthFailure(error, '微信登录未完成')
    pending.value = false
  }
}

async function enterPreview(subject: string) {
  if (pending.value) return
  pending.value = true
  loginError.value = ''
  try {
    await switchPreviewSubject(subject)
    pending.value = false
    await afterSession()
  } catch (error) {
    loginError.value = apiErrorMessage(error, '预览会话未建立')
    pending.value = false
  }
}

async function submit() {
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
</script>

<template>
  <AppFrame title="注册" ink guest-ok>
    <view class="auth-page">
      <text class="auth-brand">KANGLINK</text>
      <text class="auth-title">注册</text>
      <text class="auth-sub">
        先登录，再提交邀请码。登录接口不接收邀请码，也不会自动绑定根账户。邀请码来自扫码，也可以自己填写。未成功绑定前，注册不算完成。
      </text>
      <view v-if="loginError" class="notice">{{ loginError }}</view>
      <view v-if="errorText" class="notice">{{ errorText }}</view>
      <template v-if="!user.token">
        <template v-if="isMpWeixin">
          <view class="field">
            <text class="field__label">昵称</text>
            <view class="auth-input hit nickname-row" @click="openNicknameSheet">
              <text
                class="nickname-row__text"
                :class="{ 'nickname-row__placeholder': !nicknameReady }"
              >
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
          <button
            v-else
            class="btn btn-gold btn-block"
            :disabled="pending"
            @click="onLoginBlockedTap"
          >
            微信一键登录
          </button>
        </template>
        <template v-else>
          <PreviewAccountLogin
            :pending="pending"
            :remembered="rememberedSubject"
            @enter="enterPreview"
            @error="showLoginError"
          />
        </template>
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
      <view class="btn btn-gold btn-block hit" @click="submit">{{
        pending ? '提交中' : '完成注册'
      }}</view>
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
  color: var(--text);
}

.nickname-row__placeholder {
  color: var(--muted-2);
}

.nickname-row__arrow {
  color: var(--muted-2);
  font-size: 18px;
}
</style>
