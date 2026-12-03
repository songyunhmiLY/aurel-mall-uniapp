<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { refreshSignedInUser } from '@/auth/preview-entry'
import AppFrame from '@/components/chrome/AppFrame.vue'
import SkeletonCard from '@/components/common/SkeletonCard.vue'
import LockPanel from '@/components/common/LockPanel.vue'
import InviteQr from '@/components/visual/InviteQr.vue'
import SvgIcon from '@/components/common/SvgIcon.vue'
import { copyText } from '@/demo/format'
import { isInviteCode } from '@/invite/code'
import { saveInvitePoster } from '@/invite/save-poster'
import { openPage, routes } from '@/navigation/routes'
import { useUserStore } from '@/stores/user'

/** 小程序模板不支持 <svg>，海报品牌标走 SvgIcon（data URI）。 */
const POSTER_MARK_SVG =
  '<svg viewBox="0 0 120 120"><polygon points="60,14 98,36 98,80 60,102 22,80 22,36" fill="none" stroke="#5E8F8A" stroke-width="1.2"/><polygon points="60,30 86,45 86,75 60,90 34,75 34,45" fill="#5E8F8A" opacity="0.9"/></svg>'

const user = useUserStore()
const refreshing = ref(false)
const shareCode = computed(() =>
  user.inviteCode && isInviteCode(user.inviteCode) ? user.inviteCode : '',
)
/** 只陈述事实的中性文案，不做推广话术。 */
const inviteText = computed(() =>
  shareCode.value
    ? `我的邀请码：${shareCode.value}。在「康链荟」填写该邀请码可关联邀请关系。`
    : '',
)

onShow(() => {
  if (!user.token) return
  refreshing.value = true
  void refreshSignedInUser({ quiet: true }).finally(() => {
    refreshing.value = false
  })
})

function save() {
  if (!shareCode.value) return
  saveInvitePoster(user.nickname || '会员', shareCode.value)
}

function copyText2() {
  if (inviteText.value) void copyText(inviteText.value)
}
</script>

<template>
  <AppFrame title="邀请好友">
    <view v-if="refreshing && !shareCode" class="pad skeleton-stack">
      <SkeletonCard variant="metrics" />
    </view>
    <LockPanel
      v-else-if="!shareCode"
      title="还没有邀请码"
      text="邀请码在创业专区订单支付成功后发放。填写他人的邀请码不会把自己变成会员，登录也不会自动绑定邀请人。"
      action="前往创业专区"
      @action="openPage(routes.shop)"
    />
    <view v-else class="pad">
      <view class="poster">
        <text class="poster-kicker">KANGLINK · 科技健康</text>
        <text class="poster-title">康链荟</text>
        <text class="poster-sub">邀请好友 · 关注健康科技</text>
        <SvgIcon class="poster-mark" :svg="POSTER_MARK_SVG" width="140px" height="140px" />
        <view class="poster-foot">
          <view class="poster-qr">
            <InviteQr :code="shareCode" />
          </view>
          <view class="poster-meta">
            <text>我是 {{ user.nickname || '会员' }}</text>
            <text class="pm-hint">长按识别或扫描二维码进入</text>
          </view>
        </view>
        <view class="poster-code">
          <text class="ic-lab">我的邀请码</text>
          <text class="ic-code">{{ shareCode }}</text>
          <view class="poster-copy hit" @click="copyText(shareCode)">复制邀请码</view>
        </view>
      </view>
      <view class="invite-actions">
        <view class="btn btn-primary btn-block hit" @click="save">保存图片</view>
        <view class="btn btn-block hit" @click="copyText2">复制邀请文字</view>
      </view>
      <view class="invite-note">
        邀请码只用于关联邀请关系：下级在创业专区支付成功并入座后，订单才会计入你的市场业绩。
      </view>
    </view>
  </AppFrame>
</template>

<style scoped>
.invite-actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-3);
}

.invite-note {
  margin-top: var(--space-3);
  padding: var(--space-2) var(--space-3);
  background: var(--card-2);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}
</style>
