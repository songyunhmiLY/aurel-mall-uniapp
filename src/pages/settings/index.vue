<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { getLoginPasswordStatus } from '@/api/auth'
import { fetchKyc } from '@/api/kyc'
import { fetchPaymentPassword } from '@/api/payment-password'
import { ApiError, isAccountBlockedError } from '@/api/http'
import { clearAuthSession, sessionErrorMessage } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { openPage, resetTo, routes } from '@/navigation/routes'
import { useUserStore } from '@/stores/user'

const user = useUserStore()
const kycLabel = ref('')
const passwordSet = ref<boolean | null>(null)
const passLab = computed(() =>
  passwordSet.value === null ? '' : passwordSet.value ? '已设置' : '未设置',
)
const accountLabel = computed(() => user.nickname || '已登录')
const loginPasswordSet = ref(false)
/** 未设置显示「设置登录密码」，已设置显示「修改登录密码」。 */
const loginPasswordLabel = computed(() =>
  loginPasswordSet.value ? '修改登录密码' : '设置登录密码',
)

onShow(() => {
  void loadKyc()
  void loadPassword()
  void loadLoginPasswordStatus()
})

async function loadLoginPasswordStatus() {
  try {
    loginPasswordSet.value = (await getLoginPasswordStatus()).set
  } catch {
    loginPasswordSet.value = user.passwordSet
  }
}

async function loadKyc() {
  try {
    const profile = await fetchKyc()
    kycLabel.value = profile.verified ? '已认证' : '未认证'
  } catch (error) {
    if (isAccountBlockedError(error)) {
      sessionErrorMessage(error, '账号已停用')
      kycLabel.value = ''
      return
    }
    kycLabel.value = error instanceof ApiError && error.statusCode === 404 ? '未认证' : ''
  }
}

async function loadPassword() {
  try {
    passwordSet.value = (await fetchPaymentPassword()).set
  } catch (error) {
    if (isAccountBlockedError(error)) {
      sessionErrorMessage(error, '账号已停用')
    }
    passwordSet.value = null
  }
}

function backToMine() {
  // reLaunch 回到「我的」并清空页面栈；之后从「我的」navigateTo 进设置页，
  // 栈里就有上一页，物理返回键也能正常退回「我的」而不是退出小程序。
  resetTo(routes.mine)
}

function logout() {
  clearAuthSession()
  resetTo(routes.login)
}
</script>

<template>
  <AppFrame auth title="设置">
    <view class="pad">
      <view class="list-group">
        <view class="list-cell">
          <text class="cell-body">当前账号</text>
          <text class="muted t-13">{{ accountLabel }}</text>
        </view>
        <view class="list-cell hit" @click="openPage(routes.realName)">
          <text class="cell-body">实名认证</text>
          <text v-if="kycLabel" class="muted t-13">{{ kycLabel }}</text>
          <view class="chevron" />
        </view>
        <view class="list-cell hit" @click="openPage(routes.addresses)">
          <text class="cell-body">收货地址</text>
          <view class="chevron" />
        </view>
        <view class="list-cell hit" @click="openPage(routes.paymentAccount)">
          <text class="cell-body">收款账户</text>
          <view class="chevron" />
        </view>
        <view class="list-cell hit" @click="openPage(routes.loginPassword)">
          <text class="cell-body">{{ loginPasswordLabel }}</text>
          <text class="muted t-13">{{ loginPasswordSet ? '已设置' : '未设置' }}</text>
          <view class="chevron" />
        </view>
        <view class="list-cell hit" @click="openPage(routes.payPassword)">
          <text class="cell-body">支付密码设置</text>
          <text class="muted t-13">{{ passLab }}</text>
          <view class="chevron" />
        </view>
      </view>
      <view class="list-group mt-16">
        <view class="list-cell hit" @click="openPage(routes.agreements)">
          <text class="cell-body">用户协议</text>
          <view class="chevron" />
        </view>
        <view class="list-cell hit" @click="openPage(routes.privacy)">
          <text class="cell-body">隐私政策</text>
          <view class="chevron" />
        </view>
      </view>
      <view class="btn btn-gold btn-block mt-20 hit" @click="backToMine">返回商城</view>
      <view class="btn btn-ghost btn-block mt-12 hit" @click="logout">退出登录</view>
      <text class="hint center mt-16">康链荟 KANGLINK</text>
    </view>
  </AppFrame>
</template>
