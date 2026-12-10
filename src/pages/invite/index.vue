<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { refreshSignedInUser } from '@/auth/refresh-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import SkeletonCard from '@/components/common/SkeletonCard.vue'
import LockPanel from '@/components/common/LockPanel.vue'
import InviteQr from '@/components/visual/InviteQr.vue'
import { copyText } from '@/demo/format'
import { isInviteCode } from '@/invite/code'
import { saveInvitePoster } from '@/invite/save-poster'
import { openPage, routes } from '@/navigation/routes'
import { useUserStore } from '@/stores/user'

// #ifdef MP-WEIXIN
import { onLoad, onShareAppMessage } from '@dcloudio/uni-app'
import { saveInvitePosterMp } from '@/invite/save-poster-mp'
// #endif

const user = useUserStore()
const refreshing = ref(false)
const mpShare = ref(false)
// #ifdef MP-WEIXIN
mpShare.value = true
// #endif
const shareCode = computed(() =>
  user.inviteCode && isInviteCode(user.inviteCode) ? user.inviteCode : '',
)
const inviteText = computed(() =>
  shareCode.value ? `我的邀请码：${shareCode.value}。在「康链荟」填写该邀请码可关联邀请关系。` : '',
)

onShow(() => {
  if (!user.token) return
  refreshing.value = true
  void refreshSignedInUser({ quiet: true }).finally(() => {
    refreshing.value = false
  })
})

// #ifdef MP-WEIXIN
onLoad(() => {
  uni.showShareMenu({ menus: ['shareAppMessage'] })
})

onShareAppMessage(() => ({
  title: '康链荟 · 科技健康',
  path: shareCode.value ? `${routes.login}?inviteCode=${shareCode.value}` : routes.login,
}))
// #endif

function save() {
  if (!shareCode.value) return
  // #ifdef MP-WEIXIN
  saveInvitePosterMp({
    query: uni.createSelectorQuery(),
    name: user.nickname || '会员',
    code: shareCode.value,
  }).catch(() => undefined)
  // #endif
  // #ifndef MP-WEIXIN
  saveInvitePoster(user.nickname || '会员', shareCode.value)
  // #endif
}

function copyText2() {
  if (inviteText.value) void copyText(inviteText.value)
}
</script>

<template>
  <AppFrame auth title="邀请好友">
    <view v-if="refreshing && !shareCode" class="pad skeleton-stack">
      <SkeletonCard variant="metrics" />
    </view>
    <!-- #ifdef MP-WEIXIN -->
    <view v-else-if="!shareCode && mpShare" class="pad share-invite">
      <text class="share-invite__title">邀请好友</text>
      <text class="share-invite__desc">把康链荟转发给微信好友，一起逛逛。</text>
      <button class="btn btn-primary btn-block share-invite__btn" open-type="share">
        转发给好友
      </button>
    </view>
    <!-- #endif -->
    <!-- #ifndef MP-WEIXIN -->
    <LockPanel
      v-else-if="!shareCode && !mpShare"
      title="还没有邀请码"
      text="邀请码在甄选专区订单支付成功后发放。填写他人的邀请码不会把自己变成会员，登录也不会自动绑定邀请人。"
      action="前往甄选专区"
      @action="openPage(routes.shop)"
    />
    <!-- #endif -->
    <view v-else class="pad">
      <view class="poster">
        <text class="poster-kicker">KANGLINK · 科技健康</text>
        <text class="poster-title">康链荟</text>
        <text class="poster-sub">邀请好友 · 关注健康科技</text>
        <image class="poster-mark" src="/static/icons/poster-mark.png" />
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
    </view>
  </AppFrame>
  <!-- #ifdef MP-WEIXIN -->
  <canvas id="invite-poster" type="2d" class="poster-canvas" />
  <!-- #endif -->
</template>

<style scoped>
.invite-actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-3);
}

.share-invite {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 60px;
}

.share-invite__title {
  font-size: 18px;
  font-weight: 600;
  color: var(--ink);
}

.share-invite__desc {
  margin-top: 12px;
  margin-bottom: 24px;
  font-size: 13px;
  color: var(--muted);
  text-align: center;
}

.share-invite__btn {
  width: 100%;
}

.poster-canvas {
  position: fixed;
  left: -9999px;
  top: -9999px;
  width: 750px;
  height: 1100px;
}
</style>
