<script setup lang="ts">
import { ref } from 'vue'
import { postMiniPhone } from '@/api/auth'
import { asRecord, readString } from '@/api/record'
import { apiErrorMessage } from '@/api/http'
import { readPhoneAuthCode, type PhoneAuthEvent } from '@/platform/mp-weixin'
import { closePrivacyDialog } from '@/privacy/consent'
import { useUserStore } from '@/stores/user'

/**
 * 手机号实时验证按钮（微信 open-type=getRealtimePhoneNumber）。
 * 微信规定授权面板必须由用户点按触发，无法在登录回调后自动弹出；
 * 我的页用它做首次绑定/换绑，换绑时由微信发验证码证明当前持有该号码。
 */
const props = withDefaults(
  defineProps<{
    /** block=整行主按钮（登录页引导态）；link=行内文字按钮（我的页）。 */
    variant?: 'block' | 'link'
    /** link 态按钮文字，默认「绑定手机号」。 */
    label?: string
  }>(),
  { variant: 'block', label: '' },
)

const emit = defineEmits<{ (event: 'bound', phone: string): void }>()

const user = useUserStore()
const busy = ref(false)

function onAgreePrivacy() {
  closePrivacyDialog()
}

async function onGetPhoneNumber(event: PhoneAuthEvent) {
  if (busy.value) return
  const code = readPhoneAuthCode(event)
  if (!code) {
    uni.showToast({ title: '未取得手机号', icon: 'none' })
    return
  }
  if (!user.token) {
    uni.showToast({ title: '请先完成登录', icon: 'none' })
    return
  }
  busy.value = true
  try {
    const data = asRecord(await postMiniPhone({ code }))
    const phone = readString(data?.phone)
    if (phone) user.phone = phone
    uni.showToast({ title: '手机号已绑定', icon: 'none' })
    emit('bound', phone)
  } catch (error) {
    uni.showToast({ title: apiErrorMessage(error, '手机号未绑定'), icon: 'none' })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button
    v-if="props.variant === 'block'"
    class="btn btn-block bind-block"
    :class="user.phone ? 'btn-ghost' : 'btn-gold'"
    :disabled="busy"
    open-type="getRealtimePhoneNumber|agreePrivacyAuthorization"
    @getrealtimephonenumber="onGetPhoneNumber"
    @agreeprivacyauthorization="onAgreePrivacy"
  >
    {{ props.label || (user.phone ? '换绑手机号' : '绑定手机号') }}
  </button>
  <button
    v-else
    class="bind-link hit"
    :disabled="busy"
    open-type="getRealtimePhoneNumber|agreePrivacyAuthorization"
    @getrealtimephonenumber="onGetPhoneNumber"
    @agreeprivacyauthorization="onAgreePrivacy"
  >
    {{ props.label || (user.phone ? '换绑' : '绑定') }}
  </button>
</template>

<style scoped>
.bind-block {
  width: 100%;
}
.bind-link {
  margin: 0;
  padding: 0;
  border: none;
  background: none;
  font-size: 12px;
  line-height: 1;
  color: var(--gold);
}
.bind-link::after {
  border: none;
}
</style>
