<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { fetchOrderPage } from '@/api/order'
import { postProfile } from '@/api/auth'
import { asRecord } from '@/api/record'
import { apiErrorMessage } from '@/api/http'
import { fetchKyc } from '@/api/kyc'
import { walletAccount } from '@/api/wallet'
import PhoneBindButton from '@/components/auth/PhoneBindButton.vue'
import AppFrame from '@/components/chrome/AppFrame.vue'
import MineIcon from '@/components/mine/MineIcon.vue'
import { copyText, formatFen } from '@/demo/format'
import { ensureLogin } from '@/auth/require-login'
import { inviteShareText } from '@/invite/entry'
import { isMpWeixin } from '@/platform/mp-weixin'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { useMessageStore } from '@/stores/messages'
import { useAccessStore } from '@/stores/access'
import { useSettingsStore } from '@/stores/settings'
import { useUserStore } from '@/stores/user'
import { useWalletStore } from '@/stores/wallet'
import type { OrderStatus } from '@/types/order'

const access = useAccessStore()
const user = useUserStore()
const settings = useSettingsStore()
const wallets = useWalletStore()
const messages = useMessageStore()
const counts = ref<Record<OrderStatus, number>>({
  pending_payment: 0,
  paid: 0,
  shipped: 0,
  closed: 0,
})
/** 实名状态：未认证或加载失败时按「尚未实名」展示。 */
const kycVerified = ref(false)
const kycName = ref('')

const statuses: { id: OrderStatus; label: string; icon: string }[] = [
  { id: 'pending_payment', label: '待付款', icon: 'pay' },
  { id: 'paid', label: '已支付', icon: 'ship' },
  { id: 'shipped', label: '已发货', icon: 'recv' },
  { id: 'closed', label: '已关闭', icon: 'refund' },
]

const apps = computed(() => {
  const list: { url: string; label: string; icon: string }[] = [
    { url: routes.addresses, label: '地址管理', icon: 'pin' },
    settings.mallOpen
      ? { url: routes.invite, label: '邀请好友', icon: 'invite' }
      : { url: routes.paymentAccount, label: '收款设置', icon: 'bank' },
    { url: routes.notices, label: '系统通知', icon: 'bell' },
    { url: routes.feedback, label: '我要反馈', icon: 'edit' },
  ]
  return list
})

function availableText(key: 'points' | 'withdrawable' | 'consumption'): string {
  if (!wallets.balances) return '—'
  return formatFen(walletAccount(wallets.balances, key).availableFen)
}

onShow(() => {
  if (!user.token) return
  void wallets.load()
  void messages.refresh()
  void loadKyc()
  void fetchOrderPage(1, 100)
    .then((page) => {
      const next = { pending_payment: 0, paid: 0, shipped: 0, closed: 0 }
      for (const order of page.items) next[order.status] += 1
      counts.value = next
    })
    .catch(() => undefined)
})

async function loadKyc() {
  kycVerified.value = false
  kycName.value = ''
  try {
    const profile = await fetchKyc()
    kycVerified.value = profile.verified
    kycName.value = profile.realName
  } catch {
    // 未认证（404）或加载失败都按「尚未实名」展示。
  }
}

/** 会员行复制：邀请码 + 带参登录链接，整行可点。 */
function copyInvite() {
  const code = user.inviteCode
  if (!code) return
  copyText(inviteShareText(code))
}

function openOrders(status: string) {
  if (!ensureLogin()) return
  openPage(withQuery(routes.orderList, { status }))
}

/** 钱包资产入口：游客先登录，登录后回跳钱包页。 */
function openWallet() {
  if (ensureLogin()) openPage(routes.wallet)
}

const nicknameModalOpen = ref(false)
const nicknameDraft = ref('')

async function saveNickname(nickname: string) {
  if (!nickname) return
  try {
    await postProfile({ nickname })
    user.nickname = nickname
    uni.showToast({ title: '已保存', icon: 'none' })
  } catch (error) {
    uni.showToast({ title: apiErrorMessage(error, '昵称保存失败'), icon: 'none' })
  }
}

/** 点击昵称/编辑图标修改：小程序用 showModal editable；H5 用自定义输入弹窗。 */
function editNickname() {
  if (!user.token) return
  if (isMpWeixin) {
    uni.showModal({
      title: '修改昵称',
      editable: true,
      placeholderText: '输入新昵称（最长 32 字）',
      content: user.nickname === '微信用户' ? '' : user.nickname,
      success: (res) => {
        if (!res.confirm) return
        const nickname = (asRecord(res)?.content as string | undefined)?.trim() ?? ''
        void saveNickname(nickname)
      },
    })
    return
  }
  nicknameDraft.value = user.nickname === '微信用户' ? '' : user.nickname
  nicknameModalOpen.value = true
}

function confirmNickname() {
  const nickname = nicknameDraft.value.trim()
  nicknameModalOpen.value = false
  if (!nickname) {
    uni.showToast({ title: '请输入昵称', icon: 'none' })
    return
  }
  void saveNickname(nickname)
}
</script>

<template>
  <AppFrame title="我的" tab="mine">
    <view class="mine-head">
      <view class="mine-top">
        <view class="avatar">{{ user.avatarText }}</view>
        <view class="flex-1">
          <view class="hit nickname-line" @click="user.token ? editNickname() : ensureLogin()">
            <text class="t-20 fw-6">{{ user.token ? user.nickname || '用户' : '游客' }}</text>
            <text v-if="user.token" class="nickname-edit" aria-label="修改昵称">✎</text>
          </view>
          <view class="mine-phoneline">
            <text v-if="user.phone" class="muted-2 t-13">{{ user.phone }}</text>
            <PhoneBindButton v-if="isMpWeixin" variant="link" />
          </view>
          <view class="mine-idline">
            <template v-if="access.isMember && user.inviteCode">
              <view class="vip-invite hit" @click="copyInvite">
                <text class="vip-crown">♛</text>
                <text class="vip-invite__code">邀请码：{{ user.inviteCode }}</text>
                <text class="vip-invite__copy">复制</text>
              </view>
            </template>
            <template v-else>
              <text class="tag">{{ !user.token ? '游客' : '尚未成为会员' }}</text>
            </template>
          </view>
        </view>
        <view class="mine-gear hit" @click="openPage(routes.settings)">
          <MineIcon name="gear" color="#c5d9d6" />
        </view>
      </view>
      <view class="mt-16">
        <view class="kyc-bar hit" @click="openPage(routes.realName)">
          <text v-if="kycVerified" class="kyc-bar__text">✓ 已实名认证：{{ kycName }}</text>
          <text v-else class="kyc-bar__text">尚未实名，前往认证</text>
          <text class="kyc-bar__arrow">›</text>
        </view>
      </view>
    </view>
    <view class="mine-sheet">
      <view v-if="!settings.mallOpen" class="card asset-mini">
        <view class="hit" @click="openWallet">
          <text class="am-lab">积分</text>
          <text class="am-num">{{ availableText('points') }}</text>
        </view>
        <view class="hit" @click="openWallet">
          <text class="am-lab">提现</text>
          <text class="am-num">{{ availableText('withdrawable') }}</text>
        </view>
        <view class="hit" @click="openWallet">
          <text class="am-lab">消费</text>
          <text class="am-num">{{ availableText('consumption') }}</text>
        </view>
      </view>
      <view v-if="!settings.mallOpen" class="entry-pair">
        <view class="entry-pair__btn hit" @click="openPage(routes.invite)">
          <text class="ep-kicker">INVITE</text>
          <text class="ep-title">邀请好友</text>
          <text class="ep-desc">分享海报与邀请码</text>
        </view>
        <view class="entry-pair__btn hit" @click="openPage(routes.team)">
          <text class="ep-kicker">TEAM</text>
          <text class="ep-title">创业团队</text>
          <text class="ep-desc">查看团队关系与业绩</text>
        </view>
      </view>
      <view class="card mb-12">
        <view class="row-between card-pad" style="padding-bottom: 4px">
          <text class="fw-6">我的订单</text>
          <text class="muted t-13 hit" @click="openOrders('all')">全部</text>
        </view>
        <view class="order-status">
          <view
            v-for="item in statuses"
            :key="item.id"
            class="order-status__btn hit"
            @click="openOrders(item.id)"
          >
            <MineIcon :name="item.icon" color="#1a1e23" :size="28" />
            <text>{{ item.label }}</text>
            <text v-if="counts[item.id]" class="os-badge">{{ counts[item.id] }}</text>
          </view>
        </view>
      </view>
      <view class="card">
        <view class="card-pad" style="padding-bottom: 4px">
          <text class="fw-6">我的应用</text>
        </view>
        <view class="app-grid">
          <view
            v-for="item in apps"
            :key="item.label"
            class="app-grid__btn hit"
            @click="openPage(item.url)"
          >
            <view class="ag-ico">
              <MineIcon :name="item.icon" color="#3f6b67" />
              <text v-if="item.url === routes.notices && messages.unread > 0" class="ag-dot" />
            </view>
            <text>{{ item.label }}</text>
          </view>
        </view>
      </view>
    </view>
    <template #overlay>
      <!-- #ifdef H5 -->
      <view v-if="nicknameModalOpen" class="nickname-mask" @click="nicknameModalOpen = false">
        <view class="nickname-dialog" @click.stop>
          <text class="nickname-dialog__title">修改昵称</text>
          <input
            v-model="nicknameDraft"
            class="nickname-dialog__input"
            maxlength="32"
            placeholder="输入新昵称（最长 32 字）"
            @confirm="confirmNickname"
          />
          <view class="nickname-dialog__actions">
            <text
              class="nickname-dialog__btn nickname-dialog__btn--cancel hit"
              @click="nicknameModalOpen = false"
            >取消</text>
            <text
              class="nickname-dialog__btn nickname-dialog__btn--save hit"
              @click="confirmNickname"
            >保存</text>
          </view>
        </view>
      </view>
      <!-- #endif -->
    </template>
  </AppFrame>
</template>

<style scoped>
/* 会员邀请码：皇冠 + 邀请码，点击复制带参登录链接。 */
.vip-invite {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(212, 175, 55, 0.16);
  border: 1px solid rgba(212, 175, 55, 0.45);
}

.vip-crown {
  font-size: 15px;
  color: var(--gold, #d4af37);
  line-height: 1;
}

.vip-invite__code {
  font-size: 13px;
  font-weight: 600;
  color: var(--gold-l, #f0d98c);
}

.vip-invite__copy {
  font-size: 11px;
  color: #c5d9d6;
  opacity: 0.85;
}

/* 实名状态条：点击进实名认证页，已实名时可查看。 */
.kyc-bar {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  min-height: 38px;
  padding: 8px 14px;
  border-radius: 10px;
  background: rgba(197, 217, 214, 0.1);
  border: 1px solid rgba(197, 217, 214, 0.28);
}

.kyc-bar__text {
  font-size: 13px;
  color: #c5d9d6;
}

.kyc-bar__arrow {
  font-size: 18px;
  color: #c5d9d6;
  line-height: 1;
}

/* 昵称后的小编辑图标：仅登录用户可见，游客不显示。 */
.nickname-edit {
  margin-left: 6px;
  font-size: 12px;
  color: #9fb8b4;
  line-height: 1;
}

/* H5 昵称修改弹窗：覆盖在页面浮层之上。 */
.nickname-mask {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(11, 14, 19, 0.72);
}

.nickname-dialog {
  width: 78%;
  max-width: 340px;
  padding: 20px;
  border-radius: 14px;
  background: #1f2429;
  border: 1px solid rgba(197, 217, 214, 0.18);
}

.nickname-dialog__title {
  display: block;
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  color: #f2f5f4;
  margin-bottom: 16px;
}

.nickname-dialog__input {
  box-sizing: border-box;
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border-radius: 8px;
  background: rgba(197, 217, 214, 0.1);
  border: 1px solid rgba(197, 217, 214, 0.28);
  color: #f2f5f4;
  font-size: 14px;
}

.nickname-dialog__actions {
  display: flex;
  gap: 12px;
  margin-top: 18px;
}

.nickname-dialog__btn {
  flex: 1;
  height: 38px;
  line-height: 38px;
  text-align: center;
  border-radius: 8px;
  font-size: 14px;
}

.nickname-dialog__btn--cancel {
  background: rgba(197, 217, 214, 0.12);
  color: #c5d9d6;
}

.nickname-dialog__btn--save {
  background: var(--gold, #d4af37);
  color: #1a1e23;
  font-weight: 600;
}
</style>
